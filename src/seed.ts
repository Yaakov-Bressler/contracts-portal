import type { Dataset, Facility, ServiceLine, Vendor, Contract, ContractScope, PriceTerm, ContractNote, InvoiceCheck, LineType, EntityType, Decision } from './types';
import { TAXONOMY, TEMPLATES, REQUIRED_TYPES, groupOfType } from './taxonomy';
import { expectedAmount, round2 } from './lib/pricing';

// Everything below is fictional sample data, generated deterministically.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(20261212);
const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
const between = (a: number, b: number) => a + r() * (b - a);
const iso = (y: number, m: number, d = 1) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const addMonths = (s: string, n: number) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

const ENTITIES: [string, string, string, string, EntityType, LineType[]][] = [
  ['Maple Grove Sample Care Center', 'Springfield', 'NJ', 'New Jersey', 'Facility', ['SNF', 'ALF']],
  ['Riverbend Demo Rehab & Nursing', 'Riverton', 'NJ', 'New Jersey', 'Facility', ['SNF', 'IRF']],
  ['Cedar Hollow Sample Healthcare', 'Fairview', 'PA', 'Pennsylvania', 'Facility', ['SNF']],
  ['Lakeside Example Senior Living', 'Lakeview', 'PA', 'Pennsylvania', 'Facility', ['ALF', 'Memory Care']],
  ['Pinecrest Demo Health Campus', 'Greenville', 'MA', 'New England', 'Facility', ['SNF', 'ALF', 'IRF']],
  ['Willow Park Sample Nursing', 'Oakdale', 'MA', 'New England', 'Facility', ['SNF']],
  ['Summit Example Care & Rehab', 'Hillcrest', 'RI', 'New England', 'Facility', ['SNF', 'Memory Care']],
  ['Harbor View Demo Post Acute', 'Bayport', 'VA', 'Mid-Atlantic', 'Facility', ['SNF', 'ALF']],
  ['Chestnut Sample Rehab Center', 'Milltown', 'MD', 'Mid-Atlantic', 'Facility', ['SNF']],
  ['Brookside Example Healthcare', 'Westfield', 'VA', 'Mid-Atlantic', 'Facility', ['SNF', 'IRF']],
  ['Sample Renal Care', 'Riverton', 'NJ', 'New Jersey', 'Dialysis', []],
  ['Demo Hospice Services', 'Bayport', 'VA', 'Mid-Atlantic', 'Hospice', []],
  ['Sample Health Corporate Office', 'Springfield', 'NJ', 'New Jersey', 'Corporate', []],
];

const VENDOR_NAMES: Record<string, string[]> = {
  Trash: ['Acme Sample Waste Services', 'Greenline Demo Environmental'],
  'Medical Waste': ['BioSafe Demo Medical Waste'],
  'Pest Control': ['PestAway Demo Inc.', 'Northside Sample Exterminating'],
  Elevators: ['LiftRight Sample Elevator Co.', 'Vertical Demo Elevator'],
  'Elevator Inspection': ['Sample Elevator Inspections LLC'],
  'Fire Safety': ['SafeGuard Demo Fire & Security'],
  HVAC: ['CoolAir Demo HVAC'],
  Landscaping: ['Evergreen Sample Grounds'],
  'Snow Removal': ['Evergreen Sample Grounds'],
  Generators: ['PowerUp Demo Generator Service'],
  'Water Treatment': ['ClearFlow Sample Water'],
  Shredding: ['SecureShred Demo'],
  Pharmacy: ['RxCare Sample Pharmacy'],
  'Pharmacy Consultant': ['RxCare Sample Pharmacy'],
  Therapy: ['MotionWorks Demo Therapy'],
  Labs: ['QuickDraw Sample Labs'],
  Radiology: ['MobileView Demo Imaging'],
  'Respiratory/Oxygen': ['AirWell Sample Respiratory'],
  Transportation: ['CareRide Demo Transport'],
  Dental: ['SmileCare Sample Dental Group'],
  Podiatry: ['FootFirst Demo Podiatry'],
  Audiology: ['HearWell Sample Audiology'],
  Hospice: ['Demo Hospice Services'],
  Dialysis: ['Sample Renal Care'],
  'Dietary Consultant': ['NutriPlan Sample Consulting'],
  'Dish Machine': ['CleanDish Demo Leasing'],
  'Leased Copiers': ['Ecopy Sample Leasing'],
  'EMR Clinical Software': ['ChartPoint Demo EMR'],
  Payroll: ['PayRight Sample Payroll'],
  'Utility Supply Agreements': ['Brightline Demo Energy', 'Sample Power Supply Co.'],
  Telecommunication: ['Sample Telecom Business'],
  'Cable TV': ['Sample Cable Communications'],
  'Transfer Agreements': ['Metro Example General Hospital', 'St. Sample Medical Center'],
  'Evacuation Transfer Agreement': ['Sister Facility (Sample)'],
  'ACO/Hospital Affiliation': ['Sample Regional ACO'],
  'Housekeeping and Laundry': ['Healthcare Demo Services Group'],
  'Beautician/Salon': ['Silver Shears Sample Salon'],
  'Wound Consults': ['WoundWise Demo Physicians'],
  'Infection Prevention': ['IP Sample Consulting'],
};
const PHYSICIANS = ['Dr. Alex Placeholder, MD', 'Dr. Sam Fictional, DO', 'Dr. Jamie Sample, MD', 'Dr. Riley Example, MD', 'Dr. Morgan Demo, DO', 'Dr. Casey Testcase, MD', 'Dr. Jordan Notreal, MD'];
const ALIASES: Record<string, string[]> = {
  'Acme Sample Waste Services': ['ACME', 'Acme Waste Svcs'],
  'Greenline Demo Environmental': ['Greenline Enviromental', 'Greenline'],
  'LiftRight Sample Elevator Co.': ['Lift Right Elevator'],
  'RxCare Sample Pharmacy': ['RX Care', 'RxCare Pharmacy Services'],
};

const OPTIONAL_TYPES = ['Elevator Inspection', 'HVAC', 'Landscaping', 'Snow Removal', 'Generators', 'Water Treatment', 'Shredding', 'Pharmacy Consultant', 'Labs', 'Radiology', 'Respiratory/Oxygen', 'Transportation', 'Dental', 'Podiatry', 'Audiology', 'Hospice', 'Dialysis', 'Dietary Consultant', 'Dish Machine', 'Leased Copiers', 'Utility Supply Agreements', 'Telecommunication', 'Cable TV', 'Subacute Medical Director', 'Psychiatry', 'Infection Prevention', 'Wound Consults', 'Beautician/Salon', 'Evacuation Transfer Agreement', 'ACO/Hospital Affiliation', 'Physiatry', 'Nurse Practitioner'];
// Types signed once at the parent level and covering every facility (master agreements).
const MASTER_TYPES = ['Pharmacy', 'Therapy', 'Housekeeping and Laundry', 'EMR Clinical Software', 'Payroll', 'Medical Waste'];
const LEGAL = ['Legal Demo User', 'Pat Counsel (Sample)'];
const TODAY = '2026-12-12';

export function buildSeed(): Dataset {
  const facilities: Facility[] = ENTITIES.map(([name, city, state, region, entity_type], i) => ({ id: `f${i + 1}`, code: `ENT-${101 + i}`, name, city, state, region, entity_type }));
  const lines: ServiceLine[] = [];
  ENTITIES.forEach(([, , , , , types], i) => types.forEach((t, j) => lines.push({ id: `l${i + 1}-${j + 1}`, facility_id: `f${i + 1}`, line_type: t, beds: [120, 60, 24][j] ?? 30 })));
  const care = facilities.filter((f) => f.entity_type === 'Facility');

  const vendors: Vendor[] = [];
  const vendorByName = new Map<string, Vendor>();
  const vendorFor = (name: string, category: string) => {
    let v = vendorByName.get(name);
    if (!v) {
      const n = vendors.length + 1;
      v = { id: `v${n}`, name, category, contact_name: pick(['Pat', 'Jordan', 'Robin', 'Casey', 'Quinn', 'Drew']) + ' Example', contact_email: `billing${n}@vendor.example`, phone: `555-01${String(n).padStart(2, '0')}`, aliases: ALIASES[name] ?? [] };
      vendors.push(v); vendorByName.set(name, v);
    }
    return v;
  };

  const contracts: Contract[] = [];
  const scopes: ContractScope[] = [];
  const terms: PriceTerm[] = [];
  let cid = 0, sid = 0, tid = 0;

  const make = (type: string, facs: Facility[], vendorName: string, opts: { master?: boolean; forceLapsed?: boolean; facilityRates?: boolean } = {}) => {
    const tpl = TEMPLATES[type] ?? { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] };
    const v = vendorFor(vendorName, type);
    const startY = 2022 + Math.floor(r() * 4), startM = 1 + Math.floor(r() * 12);
    const effective = iso(startY, startM);
    const years = tpl.termYears[0] + Math.floor(r() * (tpl.termYears[1] - tpl.termYears[0] + 1));
    let expiry = addMonths(effective, years * 12);
    let auto = r() < 0.6;
    if (opts.forceLapsed) { expiry = iso(2026, 8 + Math.floor(r() * 3), 30); auto = false; }
    // Roll non-auto-renew contracts that ended long ago forward, so most are current like a real book.
    while (!auto && expiry < TODAY && !opts.forceLapsed) expiry = addMonths(expiry, 12 * years + 1).slice(0, 10);
    const roll = r();
    const status: Contract['status'] = roll < 0.06 ? 'under_review' : roll < 0.08 ? 'draft' : 'active';
    const c: Contract = {
      id: `c${++cid}`,
      title: opts.master ? `${type} master agreement` : `${type}, ${facs[0].name}`,
      contract_type: tpl.ctype, category: type, vendor_id: v.id,
      counterparty_signer: tpl.ctype === 'physician' ? vendorName : `${v.contact_name}, Account Manager`,
      status, effective_date: effective, expiry_date: expiry, auto_renew: auto, renewal_term_months: auto ? 12 : null,
      notice_days: tpl.notice, has_cost: tpl.priced.length > 0,
      document_name: `${type.replace(/[^A-Za-z]+/g, '_')}_${cid}_SAMPLE.pdf`, document_path: null,
      legal_owner: pick(LEGAL),
      summary: tpl.priced.some((p) => p.esc) ? `Annual escalator applies on each anniversary of the start date.` : tpl.priced.length ? 'Fixed pricing for the term.' : 'No cost to the facility.',
      attributes: tpl.attrs ? tpl.attrs() : {}, is_master: !!opts.master, decision: null, decision_owner: null,
    };
    contracts.push(c);
    facs.forEach((f) => scopes.push({ id: `s${++sid}`, contract_id: c.id, facility_id: f.id, service_line_id: null }));
    for (const p of tpl.priced) {
      const rate = Math.round(between(p.rate[0], p.rate[1]) * (p.rate[1] < 1 ? 10000 : 100)) / (p.rate[1] < 1 ? 10000 : 100);
      terms.push({ id: `t${++tid}`, contract_id: c.id, facility_id: null, description: p.description, rate, unit: p.unit, frequency: p.frequency, expected_quantity: p.qty, monthly_cap: p.cap ?? null, escalator_pct: p.esc ?? 0, start_date: effective });
      if (opts.facilityRates) // master agreements often carry a different rate for a larger building
        terms.push({ id: `t${++tid}`, contract_id: c.id, facility_id: facs[4]?.id ?? facs[0].id, description: `${p.description}, large campus`, rate: round2(rate * 1.12), unit: p.unit, frequency: p.frequency, expected_quantity: p.qty * 1.5, monthly_cap: p.cap ?? null, escalator_pct: p.esc ?? 0, start_date: effective });
    }
    return c;
  };

  // Master agreements: one contract, every facility.
  for (const t of MASTER_TYPES) make(t, care, VENDOR_NAMES[t]?.[0] ?? `Sample ${t} Co.`, { master: true });
  // Trash: one hauler's master covers six buildings; a second hauler serves the rest per facility.
  make('Trash', care.slice(0, 6), VENDOR_NAMES.Trash[0], { master: true, facilityRates: true });
  care.slice(6).forEach((f) => make('Trash', [f], VENDOR_NAMES.Trash[1]));

  care.forEach((f, i) => {
    // Required types per facility (a few deliberately missing to show coverage gaps).
    for (const t of REQUIRED_TYPES) {
      if (['Pharmacy', 'Trash', 'Medical Waste'].includes(t)) continue; // covered by masters above
      if ((t === 'Elevators' && (i === 5 || i === 8)) || (t === 'Fire Safety' && i === 3) || (t === 'Medical Director' && i === 9)) continue;
      const name = t === 'Medical Director' ? PHYSICIANS[i % PHYSICIANS.length] : pick(VENDOR_NAMES[t] ?? [`Sample ${t} Co.`]);
      make(t, [f], name, { forceLapsed: (t === 'Medical Director' && (i === 1 || i === 6)) || (t === 'Pest Control' && i === 4) });
    }
    for (const t of OPTIONAL_TYPES) {
      if (r() > 0.45) continue;
      const tpl = TEMPLATES[t];
      const name = tpl?.ctype === 'physician' && !VENDOR_NAMES[t] ? pick(PHYSICIANS) : pick(VENDOR_NAMES[t] ?? [`Sample ${t} Co.`]);
      make(t, [f], name);
    }
  });
  // Non-facility entities have their own, smaller books.
  const [dial, hosp, corp] = facilities.filter((f) => f.entity_type !== 'Facility');
  make('Medical Waste', [dial], VENDOR_NAMES['Medical Waste'][0]);
  make('Medical Director', [dial], 'Dr. Riley Example, MD');
  make('Transfer Agreements', [hosp], VENDOR_NAMES['Transfer Agreements'][0]);
  make('Leased Copiers', [corp], VENDOR_NAMES['Leased Copiers'][0]);
  make('Telecommunication', [corp], VENDOR_NAMES.Telecommunication[0]);

  // Legal decisions on a few upcoming renewals.
  const decided: [number, Decision][] = [[3, 'renegotiate'], [11, 'renew'], [19, 'terminate'], [27, 'renew']];
  decided.forEach(([n, d]) => { const c = contracts[n]; if (c) { c.decision = d; c.decision_owner = c.legal_owner; } });

  const notes: ContractNote[] = [];
  const lapsed = contracts.filter((c) => c.expiry_date! < TODAY && !c.auto_renew);
  lapsed.forEach((c, i) => notes.push({ id: `n${i + 1}`, contract_id: c.id, author: 'AP Demo User', body: 'Vendor still invoicing after the end date. Holding payment until legal confirms whether this renewed.', created_at: '2026-11-20T10:00:00Z' }));

  // Two sample invoice checks against the trash master agreement.
  const trash = contracts.find((c) => c.category === 'Trash' && c.is_master)!;
  const pickup = terms.find((t) => t.contract_id === trash.id && t.facility_id === null && t.description.startsWith('Scheduled'))!;
  const e1 = expectedAmount(pickup, 20, '2026-11-30');
  const checks: InvoiceCheck[] = [
    { id: 'i1', vendor_id: trash.vendor_id, facility_id: care[1].id, invoice_number: 'ACME-55821', invoice_date: '2026-11-30', lines: [{ price_term_id: pickup.id, description: pickup.description, quantity: 20, billed_amount: round2(e1 + 212.4), expected_amount: e1 }, { price_term_id: null, description: 'Fuel surcharge', quantity: 1, billed_amount: 96, expected_amount: null }], billed_total: round2(e1 + 212.4 + 96), expected_total: e1, variance: round2(212.4 + 96), result: 'mismatch', issues: ['Billed $212.40 above contract for "Scheduled pickup (8 yd)"', '"Fuel surcharge" is not a contracted charge'], checked_by: 'AP Demo User', created_at: '2026-12-02T14:00:00Z' },
    { id: 'i2', vendor_id: trash.vendor_id, facility_id: care[0].id, invoice_number: 'ACME-55790', invoice_date: '2026-11-30', lines: [{ price_term_id: pickup.id, description: pickup.description, quantity: 20, billed_amount: e1, expected_amount: e1 }], billed_total: e1, expected_total: e1, variance: 0, result: 'match', issues: [], checked_by: 'AP Demo User', created_at: '2026-12-02T14:05:00Z' },
  ];

  void groupOfType; void TAXONOMY;
  return { organization: { id: 'org1', name: 'Sample Senior Care Holdings (DEMO)' }, facilities, lines, vendors, contracts, scopes, terms, notes, checks };
}

export const DEMO_TODAY = TODAY;
