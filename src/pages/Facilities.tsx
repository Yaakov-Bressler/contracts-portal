import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { Page, StatusPill } from '../components/ui';
import { applicableTerms, expectedAmount, money, rateFmt, rateOn, today } from '../lib/pricing';

export default function Facilities() {
  const { ds } = useStore();
  return (
    <Page title="Facilities" sub={`${ds.organization.name}: ${ds.facilities.length} facilities. Several service lines can share one property and its vendors.`}>
      <div className="card scroll">
        <table>
          <thead><tr><th>Facility</th><th>Region</th><th>Service lines</th><th className="n">Contracts</th></tr></thead>
          <tbody>{ds.facilities.map((f) => (
            <tr key={f.id}>
              <td><Link to={`/facilities/${f.id}`}><b>{f.name}</b></Link><div className="small muted">{f.code} · {f.city}, {f.state}</div></td>
              <td>{f.region}</td>
              <td>{ds.lines.filter((l) => l.facility_id === f.id).map((l) => <span key={l.id} className="pill mr">{l.line_type} · {l.beds} beds</span>)}</td>
              <td className="n">{new Set(ds.scopes.filter((s) => s.facility_id === f.id).map((s) => s.contract_id)).size}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Page>
  );
}

export function FacilityDetail() {
  const { id } = useParams();
  const { ds } = useStore();
  const f = ds.facilities.find((x) => x.id === id);
  if (!f) return <Page title="Not found"><Link to="/facilities">Back</Link></Page>;
  const t = today();
  const contractIds = new Set(ds.scopes.filter((s) => s.facility_id === f.id).map((s) => s.contract_id));
  const contracts = ds.contracts.filter((c) => contractIds.has(c.id));
  const vendorIds = [...new Set(contracts.map((c) => c.vendor_id))];
  return (
    <Page title={f.name} sub={`${f.code} · ${f.city}, ${f.state} · ${ds.lines.filter((l) => l.facility_id === f.id).map((l) => l.line_type).join(', ')}`} actions={<Link to="/facilities">All facilities</Link>}>
      <section className="card">
        <h2>Rate sheet for AP</h2>
        <p className="small muted">What each vendor should charge this facility today.</p>
        <div className="scroll"><table>
          <thead><tr><th>Vendor</th><th>Charge</th><th className="n">Rate today</th><th className="n">Typical month</th></tr></thead>
          <tbody>{vendorIds.flatMap((vid) => applicableTerms(ds, vid, f.id, t).rows.map(({ term, inForce }) => (
            <tr key={term.id}>
              <td>{ds.vendors.find((v) => v.id === vid)?.name}</td>
              <td>{term.description}{!inForce && <span className="pill r-mismatch"> Not in force</span>}</td>
              <td className="n">{rateFmt(rateOn(term, t))}<div className="small muted">{term.unit}</div></td>
              <td className="n">{money(expectedAmount(term, term.expected_quantity, t))}</td>
            </tr>
          )))}</tbody>
        </table></div>
      </section>
      <section className="card">
        <h2>Contracts covering this facility</h2>
        <ul className="plain">{contracts.map((c) => <li key={c.id}><Link to={`/contracts/${c.id}`}>{c.title}</Link> <StatusPill s={c.status} /></li>)}</ul>
      </section>
    </Page>
  );
}
