import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { StatusPill } from '../components/ui';
import { SERVICE_GROUPS, groupOf, type Contract } from '../types';
import { applicableTerms, dateFmt, isInForce, money, monthlyEstimate, nextExpiry, rateFmt, rateOn, today } from '../lib/pricing';

/** Facility browser: facilities on the left, the selected facility's contracts grouped by service type on the right. */
export default function Contracts() {
  const { ds } = useStore();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const sel = params.get('f');
  const t = today();

  const contractsAt = (fid: string) => {
    const ids = new Set(ds.scopes.filter((s) => s.facility_id === fid).map((s) => s.contract_id));
    return ds.contracts.filter((c) => ids.has(c.id));
  };
  const facilities = ds.facilities.filter((f) => !q || `${f.name} ${f.city} ${f.code}`.toLowerCase().includes(q.toLowerCase()));
  const facility = ds.facilities.find((f) => f.id === sel);

  return (
    <div className="browser">
      <aside className="flist">
        <input placeholder="Find a facility" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a facility" />
        <button className={`fitem ${!sel ? 'on' : ''}`} onClick={() => setParams({})}>
          <b>All facilities</b><span className="small muted">Overview</span>
        </button>
        {facilities.map((f) => (
          <button key={f.id} className={`fitem ${sel === f.id ? 'on' : ''}`} onClick={() => setParams({ f: f.id })}>
            <b>{f.name}</b>
            <span className="small muted">{ds.lines.filter((l) => l.facility_id === f.id).map((l) => l.line_type).join(' · ')}</span>
            <span className="count">{contractsAt(f.id).length}</span>
          </button>
        ))}
        <Link className="small" to="/contracts/all">Search every contract as a list</Link>
      </aside>
      <section className="fpane">
        {facility ? <FacilityPane fid={facility.id} contracts={contractsAt(facility.id)} t={t} /> : <Overview contractsAt={contractsAt} onPick={(id) => setParams({ f: id })} />}
      </section>
    </div>
  );
}

function Overview({ contractsAt, onPick }: { contractsAt: (fid: string) => Contract[]; onPick: (id: string) => void }) {
  const { ds } = useStore();
  const groups = SERVICE_GROUPS.filter((g) => ds.contracts.some((c) => groupOf(c) === g));
  return (
    <>
      <h1>Contracts by facility</h1>
      <p className="muted">{ds.organization.name}. Pick a facility to see its contracts by service type. Numbers count contracts; red means one is expired or under legal review.</p>
      <div className="card scroll">
        <table className="matrix">
          <thead><tr><th>Facility</th>{groups.map((g) => <th key={g} className="c">{g}</th>)}</tr></thead>
          <tbody>{ds.facilities.map((f) => {
            const cs = contractsAt(f.id);
            return (
              <tr key={f.id} onClick={() => onPick(f.id)} className="clickable">
                <td><b>{f.name}</b><div className="small muted">{f.city}, {f.state}</div></td>
                {groups.map((g) => {
                  const inG = cs.filter((c) => groupOf(c) === g);
                  const issue = inG.some((c) => c.status === 'expired' || c.status === 'under_review');
                  return <td key={g} className="c">{inG.length ? <span className={`dot ${issue ? 'issue' : ''}`}>{inG.length}</span> : <span className="muted">–</span>}</td>;
                })}
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}

function FacilityPane({ fid, contracts, t }: { fid: string; contracts: Contract[]; t: string }) {
  const { ds } = useStore();
  const f = ds.facilities.find((x) => x.id === fid)!;
  const lines = ds.lines.filter((l) => l.facility_id === fid);
  const vendor = (id: string) => ds.vendors.find((v) => v.id === id)!;
  const monthlyFor = (c: Contract) =>
    isInForce(c, t) ? applicableTerms(ds, c.vendor_id, fid, t).rows.filter((r) => r.contract.id === c.id).reduce((s, r) => s + monthlyEstimate(r.term, t), 0) : 0;
  const total = contracts.reduce((s, c) => s + monthlyFor(c), 0);
  const groups = SERVICE_GROUPS.map((g) => ({ g, cs: contracts.filter((c) => groupOf(c) === g) })).filter((x) => x.cs.length);

  return (
    <>
      <div className="page-h">
        <div>
          <h1>{f.name}</h1>
          <p className="muted">{f.code} · {f.city}, {f.state} · {lines.map((l) => `${l.line_type} (${l.beds} beds)`).join(', ')}</p>
        </div>
        <div className="kpi"><div className="stat-v">{money(Math.round(total))}</div><div className="stat-l">Expected monthly contracted spend</div></div>
      </div>
      {groups.map(({ g, cs }) => (
        <section key={g} className="group">
          <h2>{g} <span className="muted small">{cs.length}</span></h2>
          <div className="svc-list">
            {cs.map((c) => {
              const v = vendor(c.vendor_id);
              const terms = applicableTerms(ds, c.vendor_id, fid, t).rows.filter((r) => r.contract.id === c.id);
              const line = ds.scopes.find((s) => s.contract_id === c.id && s.facility_id === fid && s.service_line_id);
              return (
                <Link key={c.id} to={`/contracts/${c.id}`} className="svc">
                  <div className="svc-main">
                    <div className="svc-cat">{c.category}{line && <span className="pill">{ds.lines.find((l) => l.id === line.service_line_id)?.line_type} only</span>}</div>
                    <div className="svc-vendor">{v.name}</div>
                  </div>
                  <div className="svc-price small">
                    {c.has_cost ? terms.slice(0, 2).map((r) => <div key={r.term.id}>{rateFmt(rateOn(r.term, t))} {r.term.unit}</div>) : <span className="muted">No cost</span>}
                  </div>
                  <div className="svc-end small">
                    <StatusPill s={c.status} />
                    <div className="muted">{c.expiry_date ? `Ends ${dateFmt(nextExpiry(c, t))}` : 'No end date'}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
