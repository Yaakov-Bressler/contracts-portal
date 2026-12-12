import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { Page, StatusPill } from '../components/ui';
import { CONTRACT_TYPES, CONTRACT_TYPE_LABEL, CONTRACT_STATUSES, STATUS_LABEL } from '../types';
import { dateFmt, nextExpiry, rateFmt, rateOn, today } from '../lib/pricing';

export default function ContractList() {
  const { ds } = useStore();
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [fac, setFac] = useState('');
  const [q, setQ] = useState('');
  const ven = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';
  const t = today();
  const rows = ds.contracts.filter((c) =>
    (!type || c.contract_type === type) && (!status || c.status === status) &&
    (!fac || ds.scopes.some((s) => s.contract_id === c.id && s.facility_id === fac)) &&
    (!q || `${c.title} ${ven(c.vendor_id)} ${c.category}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Page title="Contracts" sub="Each contract is stored once and linked to every facility and service line it covers.">
      <div className="filters">
        <input placeholder="Search title, vendor, category" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{CONTRACT_TYPES.map((x) => <option key={x} value={x}>{CONTRACT_TYPE_LABEL[x]}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{CONTRACT_STATUSES.map((x) => <option key={x} value={x}>{STATUS_LABEL[x]}</option>)}</select>
        <select value={fac} onChange={(e) => setFac(e.target.value)}><option value="">All facilities</option>{ds.facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
      </div>
      <div className="card scroll">
        <table>
          <thead><tr><th>Contract</th><th>Type</th><th>Status</th><th>Facilities</th><th>Pricing</th><th>Term ends</th></tr></thead>
          <tbody>{rows.map((c) => {
            const n = new Set(ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id)).size;
            const terms = ds.terms.filter((x) => x.contract_id === c.id);
            return (
              <tr key={c.id}>
                <td><Link to={`/contracts/${c.id}`}><b>{c.title}</b></Link><div className="small muted">{ven(c.vendor_id)} · {c.category}</div></td>
                <td>{CONTRACT_TYPE_LABEL[c.contract_type]}</td>
                <td><StatusPill s={c.status} /></td>
                <td>{n === ds.facilities.length ? 'All' : n}</td>
                <td className="small">{c.has_cost ? terms.slice(0, 2).map((x) => <div key={x.id}>{x.description}: {rateFmt(rateOn(x, t))} {x.unit}</div>) : <span className="muted">No cost</span>}</td>
                <td>{dateFmt(nextExpiry(c, t))}<div className="small muted">{c.auto_renew ? `Auto renews ${c.renewal_term_months ?? ''} mo` : 'No auto renew'}</div></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Page>
  );
}
