import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, uid } from '../store';
import { Page } from '../components/ui';
import { ENTITY_TYPES, LINE_TYPES, UNITS, FREQUENCIES, CONTRACT_STATUSES, type Facility, type ServiceLine, type Profile, type Role, type Contract, type ContractScope, type PriceTerm, type Vendor, type LineType, type Unit, type Frequency, type ContractStatus } from '../types';
import { TAXONOMY, TEMPLATES } from '../taxonomy';
import { parseCsv, toCsv, download, normDate, yes, money } from '../lib/csv';
import { ROLE_LABEL } from './Login';

/* ---------------- Facilities setup ---------------- */

const blankFacility = (): Facility => ({ id: uid(), code: '', name: '', city: '', state: '', region: '', entity_type: 'Facility' });

export function AdminFacilities() {
  const { ds, saveFacility } = useStore();
  const [edit, setEdit] = useState<{ f: Facility; lines: ServiceLine[] } | null>(null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const list = ds.facilities.filter((f) => !q || `${f.name} ${f.code} ${f.state}`.toLowerCase().includes(q.toLowerCase()));

  const open = (f: Facility) => setEdit({ f: { ...f }, lines: ds.lines.filter((l) => l.facility_id === f.id).map((l) => ({ ...l })) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setErr(null); setBusy(true);
    try { await saveFacility({ ...edit.f, name: edit.f.name.trim() }, edit.lines.map((l) => ({ ...l, beds: Number(l.beds) || 0 }))); setEdit(null); }
    catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };
  const setF = (patch: Partial<Facility>) => edit && setEdit({ ...edit, f: { ...edit.f, ...patch } });

  return (
    <Page title="Facilities setup" sub={`${ds.facilities.length} entities. Add each building, and its service lines with bed counts.`} actions={<><button className="btn" onClick={() => setEdit({ f: blankFacility(), lines: [] })}>Add a facility</button><Link className="btn ghost" to="/admin/import">Import from a spreadsheet</Link></>}>
      {edit && (
        <form className="card" onSubmit={save}>
          <h2>{ds.facilities.some((f) => f.id === edit.f.id) ? `Edit ${edit.f.name}` : 'New facility'}</h2>
          <div className="form4">
            <label>Name<input value={edit.f.name} onChange={(e) => setF({ name: e.target.value })} required /></label>
            <label>Short code<input value={edit.f.code} onChange={(e) => setF({ code: e.target.value })} placeholder="Optional, e.g. NJ-014" /></label>
            <label>Type<select value={edit.f.entity_type} onChange={(e) => setF({ entity_type: e.target.value as Facility['entity_type'] })}>{ENTITY_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>City<input value={edit.f.city} onChange={(e) => setF({ city: e.target.value })} /></label>
            <label>State<input value={edit.f.state} onChange={(e) => setF({ state: e.target.value.toUpperCase().slice(0, 2) })} placeholder="NJ" /></label>
            <label>Region<input value={edit.f.region} onChange={(e) => setF({ region: e.target.value })} placeholder="Optional" /></label>
          </div>
          <h3>Service lines</h3>
          {edit.lines.map((l, i) => (
            <div className="row" key={l.id}>
              <select value={l.line_type} onChange={(e) => setEdit({ ...edit, lines: edit.lines.map((x, j) => (j === i ? { ...x, line_type: e.target.value as LineType } : x)) })}>{LINE_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              <input type="number" min={0} value={l.beds || ''} placeholder="Beds" className="num" onChange={(e) => setEdit({ ...edit, lines: edit.lines.map((x, j) => (j === i ? { ...x, beds: +e.target.value } : x)) })} />
              <button type="button" className="link-btn" onClick={() => setEdit({ ...edit, lines: edit.lines.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setEdit({ ...edit, lines: [...edit.lines, { id: uid(), facility_id: edit.f.id, line_type: 'SNF', beds: 0 }] })}>Add a service line</button>
          {err && <p className="err">{err}</p>}
          <div className="row" style={{ marginTop: 14 }}><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save facility'}</button><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}
      <section className="card">
        <input placeholder="Filter by name, code or state" value={q} onChange={(e) => setQ(e.target.value)} />
        {ds.facilities.length === 0 ? <p className="muted">No facilities yet.</p> : (
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>Code</th><th>Type</th><th>Location</th><th>Service lines</th><th className="n">Contracts</th><th /></tr></thead>
            <tbody>{list.map((f) => (
              <tr key={f.id}>
                <td>{f.name}</td><td>{f.code}</td><td>{f.entity_type}</td><td>{[f.city, f.state].filter(Boolean).join(', ')}</td>
                <td>{ds.lines.filter((l) => l.facility_id === f.id).map((l) => `${l.line_type}${l.beds ? ` ${l.beds}` : ''}`).join(' · ')}</td>
                <td className="n">{new Set(ds.scopes.filter((s) => s.facility_id === f.id).map((s) => s.contract_id)).size}</td>
                <td><button className="link-btn" onClick={() => open(f)}>Edit</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </Page>
  );
}

/* ---------------- Users ---------------- */

export function AdminUsers() {
  const { listProfiles, setRole, user, live } = useStore();
  const [rows, setRows] = useState<Profile[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => listProfiles().then(setRows).catch((e) => setErr(e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);
  const change = async (p: Profile, role: Role | null) => {
    setErr(null);
    try { await setRole(p.id, role); setRows((r) => r!.map((x) => (x.id === p.id ? { ...x, role } : x))); } catch (e) { setErr((e as Error).message); }
  };
  const pending = rows?.filter((r) => !r.role) ?? [];
  return (
    <Page title="Users and access" sub="People create their own account on the sign-in page. They see nothing until you give them a role here.">
      {!live && <p className="banner">In the demo these are sample users and changes are not saved.</p>}
      {err && <p className="err">{err}</p>}
      {pending.length > 0 && <div className="verdict warn" style={{ marginTop: 0, marginBottom: 16 }}><b>{pending.length} {pending.length === 1 ? 'person is' : 'people are'} waiting for access.</b> Choose a role below.</div>}
      <section className="card">
        <dl className="dl small">
          <dt>Admin</dt><dd>Everything, including facilities setup, imports and users.</dd>
          <dt>Accounts payable</dt><dd>Sees all contracts and runs invoice checks. Cannot change contracts.</dd>
          <dt>Legal</dt><dd>Adds and edits contracts, documents and renewal decisions.</dd>
        </dl>
        {!rows ? <p className="muted">Loading…</p> : (
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} className={!p.role ? 'hl' : ''}>
                <td>{p.full_name || <span className="muted">No name</span>}</td><td>{p.email}</td>
                <td>
                  <select value={p.role ?? ''} disabled={p.id === user?.id} onChange={(e) => change(p, (e.target.value || null) as Role | null)}>
                    <option value="">No access</option>
                    {(['admin', 'ap', 'legal'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                  {p.id === user?.id && <span className="small muted"> (you)</span>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </Page>
  );
}

/* ---------------- Spreadsheet import ---------------- */

const FAC_HEAD = ['name', 'code', 'type', 'city', 'state', 'region', 'service_lines'];
const FAC_EX = [['Sample Gardens Rehab', 'NJ-001', 'Facility', 'Trenton', 'NJ', 'North', 'SNF:120; ALF:40'], ['Sample Renal Care', 'DIAL-01', 'Dialysis', 'Camden', 'NJ', '', '']];
const CON_HEAD = ['contract_ref', 'facility', 'type', 'vendor', 'status', 'start_date', 'end_date', 'auto_renew', 'renewal_months', 'notice_days', 'has_cost', 'charge', 'rate', 'unit', 'billed', 'qty_per_month', 'monthly_cap', 'yearly_increase_pct', 'legal_owner', 'summary'];
const CON_EX = [
  ['T-1', 'Sample Gardens Rehab', 'Trash', 'Example Waste Co', 'active', '2025-01-01', '2027-12-31', 'yes', '12', '60', 'yes', 'Scheduled pickup', '185', 'per pickup', 'weekly', '13', '', '3', 'Jane Legal', 'No fuel surcharges'],
  ['T-1', 'Sample Gardens Rehab', 'Trash', 'Example Waste Co', 'active', '2025-01-01', '2027-12-31', 'yes', '12', '60', 'yes', 'Container rental', '95', 'per month', 'monthly', '1', '', '0', 'Jane Legal', ''],
  ['MD-1', 'Sample Gardens Rehab', 'Medical Director', 'Dr. Example Smith', 'active', '2026-01-01', '2026-12-31', 'no', '', '90', 'yes', 'Monthly stipend', '3500', 'per month', 'monthly', '1', '', '0', '', '16 hours per month'],
  ['TA-1', 'Sample Gardens Rehab', 'Transfer Agreements', 'Example General Hospital', 'active', '2024-06-01', '', 'yes', '12', '30', 'no', '', '', '', '', '', '', '', '', 'No cost'],
];

const ALL_TYPES = TAXONOMY.flatMap((g) => g.types);
const findType = (v: string) => ALL_TYPES.find((t) => t.toLowerCase() === v.trim().toLowerCase()) ?? null;
const findUnit = (v: string) => UNITS.find((u) => u === v.trim().toLowerCase()) ?? null;
const findFreq = (v: string) => FREQUENCIES.find((u) => u === v.trim().toLowerCase()) ?? null;

interface Issue { row: number; msg: string }

export function DataImport() {
  const { ds, saveFacility, saveVendor, saveContract } = useStore();
  const [kind, setKind] = useState<'facilities' | 'contracts'>(ds.facilities.length ? 'contracts' : 'facilities');
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [progress, setProgress] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const facByKey = useMemo(() => {
    const m = new Map<string, Facility>();
    ds.facilities.forEach((f) => { m.set(f.name.toLowerCase(), f); if (f.code) m.set(f.code.toLowerCase(), f); });
    return m;
  }, [ds.facilities]);
  const vendorByKey = useMemo(() => {
    const m = new Map<string, Vendor>();
    ds.vendors.forEach((v) => { m.set(v.name.toLowerCase(), v); v.aliases.forEach((a) => m.set(a.toLowerCase(), v)); });
    return m;
  }, [ds.vendors]);

  const plan = useMemo(() => {
    if (!rows) return null;
    const issues: Issue[] = [];
    if (kind === 'facilities') {
      const out: { f: Facility; lines: ServiceLine[]; update: boolean }[] = [];
      rows.forEach((r, i) => {
        const n = i + 2;
        if (!r.name) return issues.push({ row: n, msg: 'Missing name' });
        const existing = facByKey.get(r.name.toLowerCase()) ?? (r.code ? facByKey.get(r.code.toLowerCase()) : undefined);
        const type = ENTITY_TYPES.find((t) => t.toLowerCase() === (r.type || 'facility').toLowerCase());
        if (!type) return issues.push({ row: n, msg: `Unknown type "${r.type}". Use one of: ${ENTITY_TYPES.join(', ')}` });
        const f: Facility = { id: existing?.id ?? uid(), name: r.name, code: r.code || existing?.code || '', entity_type: type, city: r.city ?? '', state: (r.state ?? '').toUpperCase(), region: r.region ?? '' };
        const lines: ServiceLine[] = [];
        for (const part of (r.service_lines ?? '').split(/[;|]/).map((x) => x.trim()).filter(Boolean)) {
          const [lt, beds] = part.split(':').map((x) => x.trim());
          const t = LINE_TYPES.find((x) => x.toLowerCase() === lt.toLowerCase());
          if (!t) { issues.push({ row: n, msg: `Unknown service line "${lt}". Use: ${LINE_TYPES.join(', ')}` }); continue; }
          lines.push({ id: uid(), facility_id: f.id, line_type: t, beds: Number(beds) || 0 });
        }
        out.push({ f, lines: lines.length || !existing ? lines : ds.lines.filter((l) => l.facility_id === f.id), update: !!existing });
      });
      return { kind, issues, facilities: out, summary: `${out.filter((x) => !x.update).length} new facilities, ${out.filter((x) => x.update).length} updated` };
    }
    // contracts: rows with the same contract_ref become one contract (several facilities and/or price lines)
    const groups = new Map<string, { rows: { r: Record<string, string>; n: number }[] }>();
    rows.forEach((r, i) => { const key = r.contract_ref || `row-${i}`; if (!groups.has(key)) groups.set(key, { rows: [] }); groups.get(key)!.rows.push({ r, n: i + 2 }); });
    const newVendors = new Map<string, Vendor>();
    const drafts: { contract: Contract; scopes: ContractScope[]; terms: PriceTerm[]; vendorNew: boolean; facs: string[] }[] = [];
    for (const [, g] of groups) {
      const h = g.rows[0].r; const n0 = g.rows[0].n;
      const type = findType(h.type ?? '');
      if (!type) { issues.push({ row: n0, msg: `Unknown contract type "${h.type}"` }); continue; }
      if (!h.vendor) { issues.push({ row: n0, msg: 'Missing vendor' }); continue; }
      const start = normDate(h.start_date ?? ''); const end = normDate(h.end_date ?? '');
      if (!start || start === 'invalid') { issues.push({ row: n0, msg: `Start date "${h.start_date}" missing or not a date (use 2026-03-01 or 3/1/2026)` }); continue; }
      if (end === 'invalid') { issues.push({ row: n0, msg: `End date "${h.end_date}" is not a date` }); continue; }
      const status = (CONTRACT_STATUSES as readonly string[]).includes((h.status || 'active').toLowerCase().replace(/\s+/g, '_')) ? (h.status || 'active').toLowerCase().replace(/\s+/g, '_') as ContractStatus : null;
      if (!status) { issues.push({ row: n0, msg: `Unknown status "${h.status}". Use: ${CONTRACT_STATUSES.join(', ')}` }); continue; }
      const id = uid();
      const facIds: string[] = []; let bad = false;
      for (const { r, n } of g.rows) {
        const f = facByKey.get((r.facility ?? '').toLowerCase());
        if (!f) { issues.push({ row: n, msg: `Facility "${r.facility}" not found. Import facilities first, or fix the spelling.` }); bad = true; continue; }
        if (!facIds.includes(f.id)) facIds.push(f.id);
      }
      if (bad || !facIds.length) continue;
      const hasCost = h.has_cost ? yes(h.has_cost) : !!h.rate;
      const terms: PriceTerm[] = [];
      if (hasCost) {
        for (const { r, n } of g.rows) {
          if (!r.charge && !r.rate) continue;
          const rate = money(r.rate ?? ''); const unit = findUnit(r.unit || 'per month'); const freq = findFreq(r.billed || 'monthly');
          if (!(rate > 0)) { issues.push({ row: n, msg: `Rate "${r.rate}" is not a positive number` }); bad = true; continue; }
          if (!unit) { issues.push({ row: n, msg: `Unknown unit "${r.unit}". Use: ${UNITS.join(', ')}` }); bad = true; continue; }
          if (!freq) { issues.push({ row: n, msg: `Unknown billing frequency "${r.billed}". Use: ${FREQUENCIES.join(', ')}` }); bad = true; continue; }
          const fac = facByKey.get((r.facility ?? '').toLowerCase())!;
          terms.push({ id: uid(), contract_id: id, facility_id: facIds.length > 1 ? fac.id : null, description: r.charge || TEMPLATES[type]?.priced[0]?.description || type, rate, unit: unit as Unit, frequency: freq as Frequency, expected_quantity: Number(r.qty_per_month) || 1, monthly_cap: r.monthly_cap ? money(r.monthly_cap) : null, escalator_pct: Number(r.yearly_increase_pct) || 0, start_date: start });
        }
        if (bad) continue;
      }
      let vendor = vendorByKey.get(h.vendor.toLowerCase()) ?? newVendors.get(h.vendor.toLowerCase());
      const vendorNew = !vendorByKey.has(h.vendor.toLowerCase());
      if (!vendor) { vendor = { id: uid(), name: h.vendor, category: type, contact_name: '', contact_email: '', phone: '', aliases: [] }; newVendors.set(h.vendor.toLowerCase(), vendor); }
      const facName = ds.facilities.find((f) => f.id === facIds[0])!.name;
      const contract: Contract = {
        id, title: `${type}, ${facIds.length > 1 ? `${facIds.length} facilities` : facName}`, contract_type: TEMPLATES[type]?.ctype ?? 'service', category: type, vendor_id: vendor.id, counterparty_signer: '',
        status, effective_date: start, expiry_date: end, auto_renew: yes(h.auto_renew ?? ''), renewal_term_months: Number(h.renewal_months) || (yes(h.auto_renew ?? '') ? 12 : null),
        notice_days: h.notice_days ? Number(h.notice_days) : null, has_cost: hasCost, document_name: null, document_path: null, legal_owner: h.legal_owner || null, summary: h.summary ?? '',
        attributes: {}, is_master: facIds.length > 1, decision: null, decision_owner: null,
      };
      drafts.push({ contract, scopes: facIds.map((f) => ({ id: uid(), contract_id: id, facility_id: f, service_line_id: null })), terms, vendorNew, facs: facIds });
    }
    return { kind, issues, drafts, newVendors: [...newVendors.values()], summary: `${drafts.length} contracts, ${newVendors.size} new vendors` };
  }, [rows, kind, facByKey, vendorByKey, ds.facilities, ds.lines]);

  const onFile = async (f: File | undefined) => {
    setDone(null); setRows(null);
    if (!f) return;
    setFileName(f.name);
    setRows(parseCsv(await f.text()));
  };

  const run = async () => {
    if (!plan) return;
    setDone(null);
    try {
      if (plan.kind === 'facilities' && plan.facilities) {
        let i = 0;
        for (const x of plan.facilities) { setProgress(`Saving facility ${++i} of ${plan.facilities.length}`); await saveFacility(x.f, x.lines); }
        setDone(`Imported ${plan.facilities.length} facilities.`);
      } else if (plan.drafts) {
        let i = 0;
        for (const v of plan.newVendors ?? []) { setProgress(`Creating vendor ${++i} of ${plan.newVendors!.length}`); await saveVendor(v); }
        i = 0;
        for (const d of plan.drafts) { setProgress(`Saving contract ${++i} of ${plan.drafts.length}`); await saveContract(d); }
        setDone(`Imported ${plan.drafts.length} contracts and ${plan.newVendors?.length ?? 0} new vendors.`);
      }
      setRows(null);
    } catch (e) { setDone(`Stopped with an error: ${(e as Error).message}. Rows saved before the error are kept.`); }
    setProgress(null);
  };

  return (
    <Page title="Import from a spreadsheet" sub="Export from your current system or fill in the template, save as CSV, and upload it here. Nothing is saved until you press Import.">
      <section className="card">
        <div className="row">
          <label className="check"><input type="radio" checked={kind === 'facilities'} onChange={() => { setKind('facilities'); setRows(null); }} /> 1. Facilities</label>
          <label className="check"><input type="radio" checked={kind === 'contracts'} onChange={() => { setKind('contracts'); setRows(null); }} /> 2. Contracts</label>
        </div>
        {kind === 'facilities' ? (
          <p className="small">One row per facility. <b>service_lines</b> looks like <code>SNF:120; ALF:40</code>. A row whose name or code already exists updates that facility.</p>
        ) : (
          <p className="small">One row per price line. Rows that share a <b>contract_ref</b> become one contract, so a master agreement across many facilities is one ref with a row per facility, each with that facility's rate. <b>facility</b> is the facility name or code. Vendors are matched by name or known alias, and new ones are created. Types must match the list in the portal (for example Trash, Medical Director, Transfer Agreements).</p>
        )}
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => download(`${kind}-template.csv`, toCsv(kind === 'facilities' ? [FAC_HEAD, ...FAC_EX] : [CON_HEAD, ...CON_EX]))}>Download the {kind} template</button>
          {kind === 'contracts' && <button type="button" className="btn ghost" onClick={() => download('contract-types.csv', toCsv([['group', 'type'], ...TAXONOMY.flatMap((g) => g.types.map((t) => [g.group, t]))]))}>Download the list of types</button>}
        </div>
        <label style={{ marginTop: 12 }}>CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} /></label>
        {kind === 'contracts' && ds.facilities.length === 0 && <p className="err">Import facilities first. Contracts are matched to facilities by name or code.</p>}
      </section>

      {done && <div className={`verdict ${done.startsWith('Stopped') ? 'bad' : 'good'}`}>{done}</div>}

      {plan && (
        <section className="card">
          <h2>Preview of {fileName}: {plan.summary}</h2>
          {plan.issues.length > 0 && (
            <div className="verdict warn" style={{ marginTop: 0 }}>
              <b>{plan.issues.length} {plan.issues.length === 1 ? 'row needs' : 'rows need'} fixing. Those rows are skipped; everything else can be imported now.</b>
              <ul className="plain small">{plan.issues.slice(0, 50).map((x, i) => <li key={i}>Row {x.row}: {x.msg}</li>)}</ul>
              {plan.issues.length > 50 && <p className="small">…and {plan.issues.length - 50} more.</p>}
            </div>
          )}
          <div className="scroll"><table>
            {plan.kind === 'facilities' ? (
              <><thead><tr><th>Name</th><th>Code</th><th>Type</th><th>Location</th><th>Service lines</th><th /></tr></thead>
                <tbody>{plan.facilities!.slice(0, 200).map((x) => <tr key={x.f.id}><td>{x.f.name}</td><td>{x.f.code}</td><td>{x.f.entity_type}</td><td>{[x.f.city, x.f.state].filter(Boolean).join(', ')}</td><td>{x.lines.map((l) => `${l.line_type} ${l.beds || ''}`).join(' · ')}</td><td>{x.update ? <span className="pill">Update</span> : <span className="pill st-active">New</span>}</td></tr>)}</tbody></>
            ) : (
              <><thead><tr><th>Contract</th><th>Vendor</th><th>Dates</th><th className="n">Facilities</th><th className="n">Price lines</th></tr></thead>
                <tbody>{plan.drafts!.slice(0, 200).map((d) => <tr key={d.contract.id}><td>{d.contract.title}</td><td>{(plan.newVendors!.find((v) => v.id === d.contract.vendor_id) ?? ds.vendors.find((v) => v.id === d.contract.vendor_id))?.name}{d.vendorNew && <span className="pill">New vendor</span>}</td><td>{d.contract.effective_date} to {d.contract.expiry_date ?? 'open'}</td><td className="n">{d.facs.length}</td><td className="n">{d.contract.has_cost ? d.terms.length : 'No cost'}</td></tr>)}</tbody></>
            )}
          </table></div>
          {(plan.facilities?.length || plan.drafts?.length) ? (
            <button className="btn" disabled={!!progress} onClick={run} style={{ marginTop: 14 }}>{progress ?? `Import ${plan.kind === 'facilities' ? plan.facilities!.length + ' facilities' : plan.drafts!.length + ' contracts'}`}</button>
          ) : <p className="muted">Nothing to import yet.</p>}
        </section>
      )}
    </Page>
  );
}
