import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore, uid, can } from '../store';
import { Page } from '../components/ui';
import { CONTRACT_STATUSES, STATUS_LABEL, UNITS, FREQUENCIES, type Contract, type PriceTerm, type ContractScope, type ContractType, type Vendor } from '../types';
import { TAXONOMY, TYPE_FIELDS, TEMPLATES } from '../taxonomy';

const today = () => new Date().toISOString().slice(0, 10);

function blankContract(): Contract {
  return {
    id: uid(), title: '', contract_type: 'service', category: '', vendor_id: '', counterparty_signer: '', status: 'active',
    effective_date: today(), expiry_date: null, auto_renew: false, renewal_term_months: 12, notice_days: 30, has_cost: true,
    document_name: null, document_path: null, legal_owner: null, summary: '', attributes: {}, is_master: false, decision: null, decision_owner: null,
  };
}

export default function ContractForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { ds, user, saveContract, saveVendor, uploadDocument } = useStore();
  const existing = ds.contracts.find((c) => c.id === id);
  const [c, setC] = useState<Contract>(() => existing ? { ...existing } : { ...blankContract(), legal_owner: user?.name ?? null });
  const [facs, setFacs] = useState<string[]>(() => existing ? [...new Set(ds.scopes.filter((s) => s.contract_id === existing.id).map((s) => s.facility_id))] : (new URLSearchParams(location.hash.split('?')[1]).get('f') ? [new URLSearchParams(location.hash.split('?')[1]).get('f')!] : []));
  const [terms, setTerms] = useState<PriceTerm[]>(() => existing ? ds.terms.filter((t) => t.contract_id === existing.id) : []);
  const [vendorQ, setVendorQ] = useState(() => (existing ? ds.vendors.find((v) => v.id === existing.vendor_id)?.name ?? '' : ''));
  const [file, setFile] = useState<File | null>(null);
  const [facQ, setFacQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = <K extends keyof Contract>(k: K, v: Contract[K]) => setC((x) => ({ ...x, [k]: v }));
  const vendorMatch = ds.vendors.find((v) => v.name.toLowerCase() === vendorQ.trim().toLowerCase() || v.aliases.some((a) => a.toLowerCase() === vendorQ.trim().toLowerCase()));
  const fields = TYPE_FIELDS[c.category] ?? [];
  const facList = useMemo(() => ds.facilities.filter((f) => !facQ || f.name.toLowerCase().includes(facQ.toLowerCase())), [ds.facilities, facQ]);
  if (!user || !can.editContracts(user.role)) return <Page title="Not allowed"><p>Only legal and admin users can add or edit contracts.</p></Page>;


  const pickType = (type: string) => {
    const tpl = TEMPLATES[type];
    setC((x) => ({ ...x, category: type, contract_type: (tpl?.ctype ?? x.contract_type) as ContractType, notice_days: x.notice_days ?? tpl?.notice ?? 30 }));
    if (!existing && terms.length === 0 && tpl?.priced.length) {
      setTerms(tpl.priced.map((p) => ({ id: uid(), contract_id: c.id, facility_id: null, description: p.description, rate: 0, unit: p.unit, frequency: p.frequency, expected_quantity: p.qty, monthly_cap: p.cap ?? null, escalator_pct: p.esc ?? 0, start_date: c.effective_date })));
    }
  };
  const addTerm = () => setTerms([...terms, { id: uid(), contract_id: c.id, facility_id: null, description: '', rate: 0, unit: 'per month', frequency: 'monthly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: c.effective_date }]);
  const setTerm = (i: number, patch: Partial<PriceTerm>) => setTerms(terms.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!c.category) return setErr('Choose a contract type.');
    if (!vendorQ.trim()) return setErr('Enter the vendor or counterparty.');
    if (!facs.length) return setErr('Choose at least one facility this contract covers.');
    if (c.has_cost && terms.some((t) => !t.description || !(t.rate > 0))) return setErr('Each price line needs a description and a rate above zero, or untick "Has a cost".');
    setBusy(true);
    try {
      let vendorId = vendorMatch?.id;
      if (!vendorId) {
        const v: Vendor = { id: uid(), name: vendorQ.trim(), category: c.category, contact_name: '', contact_email: '', phone: '', aliases: [] };
        vendorId = await saveVendor(v);
      }
      let doc = { document_path: c.document_path, document_name: c.document_name };
      if (file) { const up = await uploadDocument(c.id, file); doc = { document_path: up.path, document_name: up.name }; }
      const contract: Contract = { ...c, ...doc, vendor_id: vendorId, title: c.title.trim() || `${c.category}, ${facs.length > 1 ? `${facs.length} facilities` : ds.facilities.find((f) => f.id === facs[0])?.name}`, is_master: facs.length > 1 || c.is_master };
      const scopes: ContractScope[] = facs.map((f) => ({ id: uid(), contract_id: c.id, facility_id: f, service_line_id: null }));
      const pts = c.has_cost ? terms.map((t) => ({ ...t, contract_id: c.id, rate: Number(t.rate), expected_quantity: Number(t.expected_quantity) || 1, monthly_cap: t.monthly_cap == null || (t.monthly_cap as unknown) === '' ? null : Number(t.monthly_cap), escalator_pct: Number(t.escalator_pct) || 0, start_date: t.start_date || c.effective_date })) : [];
      await saveContract({ contract, scopes, terms: pts });
      nav(`/contracts/${c.id}`);
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };

  return (
    <Page title={existing ? `Edit: ${existing.title}` : 'Add a contract'} actions={<Link to={existing ? `/contracts/${existing.id}` : '/contracts'}>Cancel</Link>}>
      <form onSubmit={save} className="cform">
        <section className="card">
          <h2>What and who</h2>
          <div className="form4">
            <label>Contract type
              <select value={c.category} onChange={(e) => pickType(e.target.value)} required>
                <option value="">Choose…</option>
                {TAXONOMY.map((g) => <optgroup key={g.group} label={g.group}>{g.types.map((t) => <option key={t}>{t}</option>)}</optgroup>)}
              </select>
            </label>
            <label>Vendor or counterparty
              <input list="vendors" value={vendorQ} onChange={(e) => setVendorQ(e.target.value)} placeholder="Start typing…" required />
              <datalist id="vendors">{ds.vendors.map((v) => <option key={v.id} value={v.name} />)}</datalist>
              <span className="hint">{vendorQ.trim() ? (vendorMatch ? `Existing vendor: ${vendorMatch.name}` : 'New vendor will be created') : ''}</span>
            </label>
            <label>Signed by (their side)<input value={c.counterparty_signer} onChange={(e) => set('counterparty_signer', e.target.value)} /></label>
            <label>Title (optional)<input value={c.title} onChange={(e) => set('title', e.target.value)} placeholder="Generated if left blank" /></label>
          </div>
          {fields.length > 0 && (
            <div className="form4">{fields.map((k) => <label key={k}>{k}<input value={c.attributes[k] ?? ''} onChange={(e) => set('attributes', { ...c.attributes, [k]: e.target.value })} /></label>)}</div>
          )}
          <label>Summary and notes<textarea rows={2} value={c.summary} onChange={(e) => set('summary', e.target.value)} placeholder="Key terms, exclusions (e.g. no fuel surcharges), anything AP should know" /></label>
        </section>

        <section className="card">
          <h2>Facilities covered <span className="muted small">{facs.length} selected</span></h2>
          <div className="row">
            <input placeholder="Filter facilities" value={facQ} onChange={(e) => setFacQ(e.target.value)} />
            <button type="button" className="btn ghost" onClick={() => setFacs([...new Set([...facs, ...facList.map((f) => f.id)])])}>Select all shown</button>
            <button type="button" className="btn ghost" onClick={() => setFacs([])}>Clear</button>
          </div>
          {ds.facilities.length === 0 ? <p className="muted">No facilities yet. <Link to="/admin/facilities">Add facilities first</Link>.</p> : (
            <div className="checks">{facList.map((f) => (
              <label key={f.id} className="check"><input type="checkbox" checked={facs.includes(f.id)} onChange={(e) => setFacs(e.target.checked ? [...facs, f.id] : facs.filter((x) => x !== f.id))} /> {f.name}</label>
            ))}</div>
          )}
        </section>

        <section className="card">
          <h2>Dates and renewal</h2>
          <div className="form4">
            <label>Status<select value={c.status} onChange={(e) => set('status', e.target.value as Contract['status'])}>{CONTRACT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
            <label>Start date<input type="date" value={c.effective_date} onChange={(e) => set('effective_date', e.target.value)} required /></label>
            <label>End date<input type="date" value={c.expiry_date ?? ''} onChange={(e) => set('expiry_date', e.target.value || null)} /><span className="hint">Leave blank if it has no end date</span></label>
            <label>Notice to cancel (days)<input type="number" min={0} value={c.notice_days ?? ''} onChange={(e) => set('notice_days', e.target.value === '' ? null : +e.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={c.auto_renew} onChange={(e) => set('auto_renew', e.target.checked)} /> Auto renews</label>
            {c.auto_renew && <label>Renews for (months)<input type="number" min={1} value={c.renewal_term_months ?? ''} onChange={(e) => set('renewal_term_months', e.target.value === '' ? null : +e.target.value)} /></label>}
            <label>Legal owner<input value={c.legal_owner ?? ''} onChange={(e) => set('legal_owner', e.target.value || null)} /></label>
          </div>
        </section>

        <section className="card">
          <h2>Pricing</h2>
          <label className="check"><input type="checkbox" checked={c.has_cost} onChange={(e) => set('has_cost', e.target.checked)} /> Has a cost (untick for no-cost physician or transfer agreements)</label>
          {c.has_cost && (
            <>
              <div className="scroll"><table className="terms">
                <thead><tr><th>Charge</th><th>Rate ($)</th><th>Unit</th><th>Billed</th><th>Typical qty / month</th><th>Monthly cap ($)</th><th>Yearly increase %</th><th>Only at</th><th /></tr></thead>
                <tbody>{terms.map((t, i) => (
                  <tr key={t.id}>
                    <td><input value={t.description} onChange={(e) => setTerm(i, { description: e.target.value })} placeholder="e.g. Scheduled pickup" /></td>
                    <td><input type="number" step="any" min={0} value={t.rate || ''} onChange={(e) => setTerm(i, { rate: +e.target.value })} className="num" /></td>
                    <td><select value={t.unit} onChange={(e) => setTerm(i, { unit: e.target.value as PriceTerm['unit'] })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></td>
                    <td><select value={t.frequency} onChange={(e) => setTerm(i, { frequency: e.target.value as PriceTerm['frequency'] })}>{FREQUENCIES.map((u) => <option key={u}>{u}</option>)}</select></td>
                    <td><input type="number" step="any" min={0} value={t.expected_quantity} onChange={(e) => setTerm(i, { expected_quantity: +e.target.value })} className="num" /></td>
                    <td><input type="number" step="any" min={0} value={t.monthly_cap ?? ''} onChange={(e) => setTerm(i, { monthly_cap: e.target.value === '' ? null : +e.target.value })} className="num" /></td>
                    <td><input type="number" step="any" min={0} value={t.escalator_pct} onChange={(e) => setTerm(i, { escalator_pct: +e.target.value })} className="num" /></td>
                    <td><select value={t.facility_id ?? ''} onChange={(e) => setTerm(i, { facility_id: e.target.value || null })}><option value="">All covered</option>{facs.map((f) => <option key={f} value={f}>{ds.facilities.find((x) => x.id === f)?.name}</option>)}</select></td>
                    <td><button type="button" className="link-btn" onClick={() => setTerms(terms.filter((_, j) => j !== i))} aria-label="Remove line">Remove</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
              <button type="button" className="btn ghost" onClick={addTerm}>Add price line</button>
              <p className="hint">The yearly increase applies on each anniversary of the start date. AP's invoice check uses these lines to calculate what each invoice should be.</p>
            </>
          )}
        </section>

        <section className="card">
          <h2>Signed document</h2>
          {c.document_name && !file && <p>Current file: <b>{c.document_name}</b></p>}
          <input type="file" accept=".pdf,.doc,.docx,.png,.jpg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </section>

        {err && <p className="err">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Save contract'}</button>
      </form>
    </Page>
  );
}
