import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { Page, StatusPill, ResultPill } from '../components/ui';
import { money, dateFmt, monthlyTotal, monthlyAt, isLapsed, today } from '../lib/pricing';

export default function Vendors() {
  const { ds } = useStore();
  const [q, setQ] = useState('');
  const t = today();
  const rows = ds.vendors.map((v) => {
    const cs = ds.contracts.filter((c) => c.vendor_id === v.id);
    const facs = new Set(ds.scopes.filter((s) => cs.some((c) => c.id === s.contract_id)).map((s) => s.facility_id));
    return { v, cs, facs: facs.size, spend: cs.reduce((s, c) => s + monthlyTotal(ds, c, t), 0), lapsed: cs.filter((c) => isLapsed(c, t)).length };
  }).filter((x) => !q || `${x.v.name} ${x.v.aliases.join(' ')} ${x.v.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.spend - a.spend);
  const total = rows.reduce((s, r) => s + r.spend, 0);
  return (
    <Page title="Vendors" sub={`Each vendor is one record shared by every facility. ${rows.length} vendors, ${money(Math.round(total))} expected per month.`}>
      <div className="filters"><input placeholder="Search vendor, old spelling or category" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card scroll">
        <table>
          <thead><tr><th>Vendor</th><th>Type</th><th className="n">Contracts</th><th className="n">Facilities</th><th className="n">Expected monthly</th><th>Share of spend</th></tr></thead>
          <tbody>{rows.map(({ v, cs, facs, spend, lapsed }) => (
            <tr key={v.id}>
              <td><Link to={`/vendors/${v.id}`}><b>{v.name}</b></Link>{lapsed > 0 && <span className="pill r-mismatch"> {lapsed} lapsed</span>}{v.aliases.length > 0 && <div className="small muted">Merged from: {v.aliases.join(', ')}</div>}</td>
              <td className="small">{v.category}</td>
              <td className="n">{cs.length}</td><td className="n">{facs}</td>
              <td className="n">{spend ? money(Math.round(spend)) : <span className="muted">{cs.some((c) => c.has_cost) ? 'Not in force' : 'No cost'}</span>}</td>
              <td style={{ minWidth: 120 }}>{spend > 0 && <div className="bar"><span style={{ width: `${Math.max(2, (spend / rows[0].spend) * 100)}%` }} /></div>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Page>
  );
}

export function VendorDetail() {
  const { id } = useParams();
  const { ds } = useStore();
  const t = today();
  const v = ds.vendors.find((x) => x.id === id);
  if (!v) return <Page title="Not found"><Link to="/vendors">Back</Link></Page>;
  const cs = ds.contracts.filter((c) => c.vendor_id === v.id);
  const checks = ds.checks.filter((c) => c.vendor_id === v.id);
  const fac = (fid: string) => ds.facilities.find((f) => f.id === fid)?.name ?? '';
  const byFacility = ds.facilities.map((f) => ({ f, cs: cs.filter((c) => ds.scopes.some((s) => s.contract_id === c.id && s.facility_id === f.id)) }))
    .filter((x) => x.cs.length).map((x) => ({ ...x, spend: x.cs.reduce((s, c) => s + monthlyAt(ds, c, x.f.id, t), 0) }));
  return (
    <Page title={v.name} sub={`${v.category} · ${v.contact_name} · ${v.contact_email} · ${v.phone}`} actions={<Link to="/vendors">All vendors</Link>}>
      {v.aliases.length > 0 && <p className="small muted">Also appeared in old records as: {v.aliases.join(', ')}</p>}
      <div className="grid2">
        <section className="card">
          <h2>Spend by facility</h2>
          <table><thead><tr><th>Facility</th><th>Contract</th><th className="n">Monthly</th></tr></thead>
            <tbody>{byFacility.map(({ f, cs: fcs, spend }) => (
              <tr key={f.id}><td><Link to={`/contracts?f=${f.id}`}>{f.name}</Link></td><td className="small">{fcs.map((c) => <div key={c.id}><Link to={`/contracts/${c.id}`}>{c.category}{c.is_master ? ' (master)' : ''}</Link></div>)}</td><td className="n">{money(Math.round(spend))}</td></tr>
            ))}</tbody>
          </table>
        </section>
        <section className="card">
          <h2>Contracts</h2>
          <ul className="plain">{cs.map((c) => <li key={c.id}><Link to={`/contracts/${c.id}`}>{c.title}</Link> {isLapsed(c, t) ? <span className="pill r-mismatch">Lapsed</span> : <StatusPill s={c.status} />}</li>)}</ul>
          <h2>Invoice checks</h2>
          {checks.length === 0 ? <p className="muted">None yet.</p> : (
            <table><thead><tr><th>Invoice</th><th>Facility</th><th className="n">Variance</th><th>Result</th></tr></thead>
              <tbody>{checks.map((c) => <tr key={c.id}><td>{c.invoice_number}<div className="small muted">{dateFmt(c.invoice_date)}</div></td><td>{fac(c.facility_id)}</td><td className="n">{money(c.variance)}</td><td><ResultPill r={c.result} /></td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>
    </Page>
  );
}
