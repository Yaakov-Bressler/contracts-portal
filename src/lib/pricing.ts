import type { Contract, Dataset, PriceTerm, InvoiceLine, CheckResult } from '../types';

export const today = () => new Date().toISOString().slice(0, 10);

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function addDays(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole anniversaries of start_date passed as of `date`. */
export function anniversaries(start: string, date: string) {
  const s = new Date(start + 'T00:00:00Z'), d = new Date(date + 'T00:00:00Z');
  let years = d.getUTCFullYear() - s.getUTCFullYear();
  if (d.getUTCMonth() < s.getUTCMonth() || (d.getUTCMonth() === s.getUTCMonth() && d.getUTCDate() < s.getUTCDate())) years--;
  return Math.max(0, years);
}

/** Contract rate in force on `date`, after annual escalators. */
export function rateOn(term: PriceTerm, date: string) {
  const r = term.rate * Math.pow(1 + term.escalator_pct / 100, anniversaries(term.start_date, date));
  return Math.round(r * 10000) / 10000;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function expectedAmount(term: PriceTerm, qty: number, date: string) {
  let amt = rateOn(term, date) * qty;
  if (term.monthly_cap != null) amt = Math.min(amt, term.monthly_cap);
  return round2(amt);
}

export function monthlyEstimate(term: PriceTerm, date: string) {
  const perMonth: Record<string, number> = { weekly: 1, monthly: 1, quarterly: 1 / 3, annual: 1 / 12, 'per occurrence': 1 };
  return expectedAmount(term, term.expected_quantity, date) * (perMonth[term.frequency] ?? 1);
}

export function isInForce(c: Contract, date: string) {
  if (c.status === 'terminated' || c.status === 'draft') return false;
  if (c.effective_date > date) return false;
  if (c.expiry_date && c.expiry_date < date && !c.auto_renew) return false;
  return true;
}

/** Next expiry date, rolling auto-renew terms forward. */
export function nextExpiry(c: Contract, from = today()): string | null {
  if (!c.expiry_date) return null;
  let e = c.expiry_date;
  if (c.auto_renew && c.renewal_term_months) {
    while (e < from) {
      const d = new Date(e + 'T00:00:00Z');
      d.setUTCMonth(d.getUTCMonth() + c.renewal_term_months);
      e = d.toISOString().slice(0, 10);
    }
  }
  return e;
}

export function noticeDeadline(c: Contract, from = today()) {
  const e = nextExpiry(c, from);
  return e && c.notice_days != null ? addDays(e, -c.notice_days) : null;
}

/** Price terms for a vendor at a facility. A facility-specific term overrides a general one with the same name. */
export function applicableTerms(ds: Dataset, vendorId: string, facilityId: string, date: string) {
  const contracts = ds.contracts.filter(
    (c) => c.vendor_id === vendorId && ds.scopes.some((s) => s.contract_id === c.id && s.facility_id === facilityId),
  );
  const rows: { contract: Contract; term: PriceTerm; inForce: boolean }[] = [];
  const key = (t: PriceTerm) => t.description.split(',')[0];
  for (const c of contracts) {
    const terms = ds.terms.filter((t) => t.contract_id === c.id && (t.facility_id === null || t.facility_id === facilityId));
    const specific = new Set(terms.filter((t) => t.facility_id === facilityId).map(key));
    for (const t of terms) {
      if (t.facility_id === null && specific.has(key(t))) continue;
      rows.push({ contract: c, term: t, inForce: isInForce(c, date) });
    }
  }
  return { contracts, rows };
}

export const TOLERANCE = 1; // dollars

export function evaluate(lines: InvoiceLine[], contractsFound: number, notInForce: boolean): { result: CheckResult; issues: string[]; expected: number; billed: number } {
  const issues: string[] = [];
  const billed = round2(lines.reduce((s, l) => s + (l.billed_amount || 0), 0));
  const expected = round2(lines.reduce((s, l) => s + (l.expected_amount ?? 0), 0));
  if (contractsFound === 0) return { result: 'no_contract', issues: ['No contract on file for this vendor at this facility'], expected, billed };
  if (notInForce) issues.push('Contract was not in force on the invoice date (lapsed, draft or not yet effective). Hold until legal decides.');
  for (const l of lines) {
    if (l.expected_amount == null) issues.push(`"${l.description}" is not a contracted charge`);
    else if (l.billed_amount - l.expected_amount > TOLERANCE) issues.push(`Billed ${money(l.billed_amount - l.expected_amount)} above contract for "${l.description}"`);
    else if (l.expected_amount - l.billed_amount > TOLERANCE) issues.push(`Billed ${money(l.expected_amount - l.billed_amount)} under contract for "${l.description}" (check quantity)`);
  }
  return { result: issues.length ? 'mismatch' : 'match', issues, expected, billed };
}

export const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n: number) => '$' + fmt(n);
export const rateFmt = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 4 : 2 });
export const dateFmt = (iso: string | null) =>
  iso ? new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }) : 'No end date';

/** Ended, did not auto renew, and nobody has closed it out: still being treated as live. */
export function isLapsed(c: Contract, date = today()) {
  return (c.status === 'active' || c.status === 'under_review') && !!c.expiry_date && c.expiry_date < date && !c.auto_renew;
}

/** Expected monthly spend for one contract at one facility. */
export function monthlyAt(ds: Dataset, c: Contract, facilityId: string, date = today()) {
  if (!isInForce(c, date) || isLapsed(c, date)) return 0;
  return applicableTerms(ds, c.vendor_id, facilityId, date).rows.filter((r) => r.contract.id === c.id).reduce((s, r) => s + monthlyEstimate(r.term, date), 0);
}

/** Expected monthly spend for a contract across every facility it covers. */
export function monthlyTotal(ds: Dataset, c: Contract, date = today()) {
  const facs = new Set(ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id));
  let sum = 0;
  for (const f of facs) sum += monthlyAt(ds, c, f, date);
  return sum;
}
