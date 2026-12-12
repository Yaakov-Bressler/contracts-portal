import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, uid } from '../store';
import { Page } from '../components/ui';
import type { InvoiceLine } from '../types';
import { applicableTerms, evaluate, expectedAmount, money, rateFmt, rateOn, dateFmt, isInForce, isLapsed } from '../lib/pricing';

export default function InvoiceCheckPage() {
  const { ds, addCheck, user } = useStore();
  const [vendorId, setVendorId] = useState(ds.checks[0]?.vendor_id ?? ds.vendors[0].id);
  const [facilityId, setFacilityId] = useState(ds.checks[0]?.facility_id ?? ds.facilities[0].id);
  const [date, setDate] = useState('2026-11-30');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [entries, setEntries] = useState<Record<string, { q: string; b: string }>>({});
  const [extra, setExtra] = useState<{ d: string; b: string }[]>([]);
  const [saved, setSaved] = useState<string | null>(null);

  const { contracts, rows } = useMemo(() => applicableTerms(ds, vendorId, facilityId, date), [ds, vendorId, facilityId, date]);
  const key = `${vendorId}|${facilityId}|`;

  const lines: InvoiceLine[] = [
    ...rows.map(({ term }) => {
      const e = entries[key + term.id] ?? { q: '', b: '' };
      const q = parseFloat(e.q) || 0;
      return { price_term_id: term.id, description: term.description, quantity: q, billed_amount: parseFloat(e.b) || 0, expected_amount: expectedAmount(term, q, date) };
    }).filter((l) => l.quantity || l.billed_amount),
    ...extra.filter((x) => x.d || x.b).map((x) => ({ price_term_id: null, description: x.d || 'Uncontracted charge', quantity: 1, billed_amount: parseFloat(x.b) || 0, expected_amount: null })),
  ];
  const notInForce = contracts.length > 0 && !contracts.some((c) => isInForce(c, date) && !isLapsed(c, date));
  const ev = evaluate(lines, contracts.length, notInForce);
  const set = (id: string, f: 'q' | 'b', v: string) => setEntries((s) => ({ ...s, [key + id]: { ...(s[key + id] ?? { q: '', b: '' }), [f]: v } }));

  const save = () => {
    const id = uid();
    addCheck({ id, vendor_id: vendorId, facility_id: facilityId, invoice_number: invoiceNo || '(no number)', invoice_date: date, lines, billed_total: ev.billed, expected_total: ev.expected, variance: Math.round((ev.billed - ev.expected) * 100) / 100, result: ev.result, issues: ev.issues, checked_by: user!.name, created_at: new Date().toISOString() });
    setSaved(invoiceNo || 'invoice');
    setEntries({}); setExtra([]); setInvoiceNo('');
  };

  return (
    <Page title="Check an invoice" sub="Compare what a vendor billed with the contract rate in force on the invoice date, including escalators and monthly caps.">
      <div className="card">
        <div className="form4">
          <label>Vendor<select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>{[...ds.vendors].sort((a, b) => a.name.localeCompare(b.name)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
          <label>Facility<select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>{ds.facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
          <label>Invoice date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Invoice number<input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="e.g. ACME-55821" /></label>
        </div>
        {contracts.length === 0 ? (
          <div className="verdict bad"><b>No contract on file</b><p>This vendor has no contract covering this facility. Hold the invoice and ask legal.</p></div>
        ) : (
          <>
            <p className="small muted">Contracts found: {contracts.map((c) => <Link key={c.id} to={`/contracts/${c.id}`} className="mr">{c.title}</Link>)}</p>
            {rows.length === 0 ? <p>These contracts have no cost terms (for example a no-cost physician or transfer agreement). Any charge is unexpected.</p> : (
              <div className="scroll"><table>
                <thead><tr><th>Contracted charge</th><th className="n">Rate on {dateFmt(date)}</th><th className="n">Qty billed</th><th className="n">Amount billed</th><th className="n">Should be</th></tr></thead>
                <tbody>{rows.map(({ contract, term, inForce }) => {
                  const e = entries[key + term.id] ?? { q: '', b: '' };
                  const exp = expectedAmount(term, parseFloat(e.q) || 0, date);
                  return (
                    <tr key={term.id}>
                      <td>{term.description}<div className="small muted">{contract.title}{term.escalator_pct ? ` · ${term.escalator_pct}% yearly escalator` : ''}{term.monthly_cap != null ? ` · cap ${money(term.monthly_cap)}/mo` : ''}{!inForce && ' · NOT IN FORCE'}</div></td>
                      <td className="n">{rateFmt(rateOn(term, date))}<div className="small muted">{term.unit}</div></td>
                      <td className="n"><input className="num" type="number" step="any" value={e.q} onChange={(ev) => set(term.id, 'q', ev.target.value)} placeholder={String(term.expected_quantity)} /></td>
                      <td className="n"><input className="num" type="number" step="0.01" value={e.b} onChange={(ev) => set(term.id, 'b', ev.target.value)} /></td>
                      <td className="n">{e.q ? money(exp) : ''}</td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            )}
            <div className="extra">
              <div className="small muted">Charges on the invoice that aren't in the contract (fuel surcharge, admin fee…)</div>
              {extra.map((x, i) => (
                <div key={i} className="row">
                  <input value={x.d} placeholder="Description" onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, d: e.target.value } : y)))} />
                  <input className="num" type="number" step="0.01" value={x.b} placeholder="Amount" onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, b: e.target.value } : y)))} />
                </div>
              ))}
              <button className="btn ghost" onClick={() => setExtra([...extra, { d: '', b: '' }])}>Add uncontracted charge</button>
            </div>
          </>
        )}
        {lines.length > 0 && (
          <div className={`verdict ${ev.result === 'match' ? '' : 'bad'}`}>
            <b>{ev.result === 'match' ? 'Matches contract: OK to pay' : 'Mismatch: do not pay as billed'}</b>
            <div>Billed {money(ev.billed)} · contract says {money(ev.expected)} · difference {money(Math.round((ev.billed - ev.expected) * 100) / 100)}</div>
            {ev.issues.length > 0 && <ul>{ev.issues.map((s) => <li key={s}>{s}</li>)}</ul>}
            <button className="btn" onClick={save}>Save to check log</button>
          </div>
        )}
        {saved && <p className="ok">Saved {saved} to the <Link to="/checks">invoice check log</Link>.</p>}
      </div>
    </Page>
  );
}
