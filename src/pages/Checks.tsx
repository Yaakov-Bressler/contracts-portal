import { useState } from 'react';
import { useStore } from '../store';
import { Page, ResultPill } from '../components/ui';
import { money, dateFmt } from '../lib/pricing';

export default function Checks() {
  const { ds } = useStore();
  const [only, setOnly] = useState(false);
  const fac = (id: string) => ds.facilities.find((f) => f.id === id)?.name ?? '';
  const ven = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';
  const rows = ds.checks.filter((c) => !only || c.result !== 'match');
  const overbilled = ds.checks.filter((c) => c.variance > 0).reduce((s, c) => s + c.variance, 0);
  return (
    <Page title="Invoice check log" sub={`Every invoice AP has checked. Overbilling caught so far: ${money(overbilled)}.`}>
      <label className="check"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Show only flagged</label>
      <div className="card scroll">
        <table>
          <thead><tr><th>Invoice</th><th>Vendor</th><th>Facility</th><th className="n">Billed</th><th className="n">Contract</th><th className="n">Variance</th><th>Result</th><th>Checked by</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}>
              <td>{c.invoice_number}<div className="small muted">{dateFmt(c.invoice_date)}</div></td>
              <td>{ven(c.vendor_id)}</td><td>{fac(c.facility_id)}</td>
              <td className="n">{money(c.billed_total)}</td><td className="n">{money(c.expected_total)}</td>
              <td className={`n ${c.variance > 1 ? 'bad' : ''}`}>{money(c.variance)}</td>
              <td><ResultPill r={c.result} />{c.issues.map((i) => <div key={i} className="small">{i}</div>)}</td>
              <td className="small">{c.checked_by}<div className="muted">{dateFmt(c.created_at)}</div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Page>
  );
}
