import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { Page, StatusPill, ResultPill } from '../components/ui';
import { money, dateFmt } from '../lib/pricing';

export default function Vendors() {
  const { ds } = useStore();
  return (
    <Page title="Vendors" sub="Each vendor is stored once and shared across facilities and service lines.">
      <div className="card scroll">
        <table>
          <thead><tr><th>Vendor</th><th>Category</th><th>Contact</th><th className="n">Contracts</th><th className="n">Facilities</th></tr></thead>
          <tbody>{ds.vendors.map((v) => {
            const cs = ds.contracts.filter((c) => c.vendor_id === v.id);
            const facs = new Set(ds.scopes.filter((s) => cs.some((c) => c.id === s.contract_id)).map((s) => s.facility_id));
            return (
              <tr key={v.id}>
                <td><Link to={`/vendors/${v.id}`}><b>{v.name}</b></Link></td>
                <td>{v.category}</td>
                <td className="small">{v.contact_name}<div className="muted">{v.contact_email} · {v.phone}</div></td>
                <td className="n">{cs.length}</td><td className="n">{facs.size}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Page>
  );
}

export function VendorDetail() {
  const { id } = useParams();
  const { ds } = useStore();
  const v = ds.vendors.find((x) => x.id === id);
  if (!v) return <Page title="Not found"><Link to="/vendors">Back</Link></Page>;
  const cs = ds.contracts.filter((c) => c.vendor_id === v.id);
  const checks = ds.checks.filter((c) => c.vendor_id === v.id);
  const fac = (fid: string) => ds.facilities.find((f) => f.id === fid)?.name ?? '';
  return (
    <Page title={v.name} sub={`${v.category} · ${v.contact_name} · ${v.contact_email}`} actions={<Link to="/vendors">All vendors</Link>}>
      <section className="card">
        <h2>Contracts</h2>
        <ul className="plain">{cs.map((c) => <li key={c.id}><Link to={`/contracts/${c.id}`}>{c.title}</Link> <StatusPill s={c.status} /> <span className="small muted">{new Set(ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id)).size} facilities</span></li>)}</ul>
      </section>
      <section className="card">
        <h2>Invoice checks</h2>
        {checks.length === 0 ? <p className="muted">None yet.</p> : (
          <table><thead><tr><th>Invoice</th><th>Facility</th><th className="n">Variance</th><th>Result</th></tr></thead>
            <tbody>{checks.map((c) => <tr key={c.id}><td>{c.invoice_number}<div className="small muted">{dateFmt(c.invoice_date)}</div></td><td>{fac(c.facility_id)}</td><td className="n">{money(c.variance)}</td><td><ResultPill r={c.result} /></td></tr>)}</tbody>
          </table>
        )}
      </section>
    </Page>
  );
}
