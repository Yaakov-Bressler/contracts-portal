import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { StatusPill } from '../components/ui';
import { ENTITY_TYPES, type Contract, type Dataset } from '../types';
import { TAXONOMY, REQUIRED_TYPES } from '../taxonomy';
import { applicableTerms, dateFmt, daysBetween, isLapsed, money, monthlyAt, nextExpiry, noticeDeadline, rateFmt, rateOn, today } from '../lib/pricing';

const contractsAt = (ds: Dataset, fid: string) => {
  const ids = new Set(ds.scopes.filter((s) => s.facility_id === fid).map((s) => s.contract_id));
  return ds.contracts.filter((c) => ids.has(c.id) && c.status !== 'terminated');
};

/** Facility browser: entities on the left; the chosen one's contracts filed by group and type, like the current system, plus money and renewal signals. */
export default function Contracts() {
  const { ds } = useStore();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [etype, setEtype] = useState('');
  const sel = params.get('f');
  const t = today();
  const list = ds.facilities.filter((f) => (!etype || f.entity_type === etype) && (!q || `${f.name} ${f.city} ${f.state}`.toLowerCase().includes(q.toLowerCase())));
  const flags = (fid: string) => contractsAt(ds, fid).filter((c) => isLapsed(c, t)).length;

  return (
    <div className="browser">
      <aside className="flist">
        <input placeholder="Find a facility or entity" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find" />
        <div className="chips">
          <button className={!etype ? 'on' : ''} onClick={() => setEtype('')}>All</button>
          {ENTITY_TYPES.map((x) => <button key={x} className={etype === x ? 'on' : ''} onClick={() => setEtype(x)}>{x}</button>)}
        </div>
        <button className={`fitem ${!sel ? 'on' : ''}`} onClick={() => setParams({})}><b>Portfolio overview</b><span className="small muted">All entities by group</span></button>
        {list.map((f) => (
          <button key={f.id} className={`fitem ${sel === f.id ? 'on' : ''}`} onClick={() => setParams({ f: f.id })}>
            <b>{f.name}</b>
            <span className="small muted">{f.entity_type === 'Facility' ? ds.lines.filter((l) => l.facility_id === f.id).map((l) => l.line_type).join(' · ') : f.entity_type} · {f.state}</span>
            <span className="count">{flags(f.id) ? <span className="flag" title="Lapsed contracts">{flags(f.id)}</span> : contractsAt(ds, f.id).length}</span>
          </button>
        ))}
        <Link className="small" to="/contracts/all">Search every contract as a list</Link>
      </aside>
      <section className="fpane">{sel && ds.facilities.some((f) => f.id === sel) ? <FacilityPane fid={sel} key={sel} /> : <Overview onPick={(id) => setParams({ f: id })} />}</section>
    </div>
  );
}

function Overview({ onPick }: { onPick: (id: string) => void }) {
  const { ds } = useStore();
  const t = today();
  return (
    <>
      <h1>Portfolio overview</h1>
      <p className="muted">Contracts per entity in each group. Red marks a lapsed contract (ended, no auto renew, still treated as live). Amber marks a required type that's missing.</p>
      <div className="card scroll">
        <table className="matrix">
          <thead><tr><th>Entity</th>{TAXONOMY.map((g) => <th key={g.group} className="c">{g.group}</th>)}<th className="n">Monthly</th></tr></thead>
          <tbody>{ds.facilities.map((f) => {
            const cs = contractsAt(ds, f.id);
            const missing = f.entity_type === 'Facility' ? REQUIRED_TYPES.filter((rt) => !cs.some((c) => c.category === rt)) : [];
            const spend = cs.reduce((s, c) => s + monthlyAt(ds, c, f.id, t), 0);
            return (
              <tr key={f.id} onClick={() => onPick(f.id)} className="clickable">
                <td><b>{f.name}</b><div className="small muted">{f.entity_type} · {f.city}, {f.state}</div></td>
                {TAXONOMY.map((g) => {
                  const inG = cs.filter((c) => g.types.includes(c.category));
                  const bad = inG.some((c) => isLapsed(c, t));
                  const gap = missing.some((m) => g.types.includes(m));
                  return <td key={g.group} className="c">{inG.length || gap ? <span className={`dot ${bad ? 'issue' : gap ? 'gap' : ''}`} title={gap ? `Missing: ${missing.filter((m) => g.types.includes(m)).join(', ')}` : ''}>{inG.length}</span> : <span className="muted">–</span>}</td>;
                })}
                <td className="n">{money(Math.round(spend))}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}

function FacilityPane({ fid }: { fid: string }) {
  const { ds } = useStore();
  const t = today();
  const [showEmpty, setShowEmpty] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const f = ds.facilities.find((x) => x.id === fid)!;
  const lines = ds.lines.filter((l) => l.facility_id === fid);
  const cs = contractsAt(ds, fid);
  const total = cs.reduce((s, c) => s + monthlyAt(ds, c, fid, t), 0);
  const lapsed = cs.filter((c) => isLapsed(c, t));
  const soon = cs.filter((c) => { const n = noticeDeadline(c, t); return !isLapsed(c, t) && n && daysBetween(t, n) >= 0 && daysBetween(t, n) <= 60; });
  const missing = f.entity_type === 'Facility' ? REQUIRED_TYPES.filter((rt) => !cs.some((c) => c.category === rt)) : [];
  const review = cs.filter((c) => c.status === 'under_review' || c.status === 'draft');

  return (
    <>
      <div className="page-h">
        <div>
          <div className="small muted">{f.entity_type} · {f.code}</div>
          <h1>{f.name}</h1>
          <p className="muted">{f.city}, {f.state}{lines.length ? ' · ' + lines.map((l) => `${l.line_type} ${l.beds} beds`).join(', ') : ''}</p>
        </div>
        <div className="kpis">
          <div><div className="stat-v">{cs.length}</div><div className="stat-l">Contracts</div></div>
          <div><div className="stat-v">{money(Math.round(total))}</div><div className="stat-l">Expected per month</div></div>
        </div>
      </div>

      {(lapsed.length > 0 || soon.length > 0 || missing.length > 0 || review.length > 0) && (
        <div className="attn">
          {lapsed.map((c) => <Link key={c.id} to={`/contracts/${c.id}`} className="attn-i bad"><b>Lapsed</b> {c.category}: ended {dateFmt(c.expiry_date)}, no auto renew</Link>)}
          {soon.map((c) => <Link key={c.id} to={`/contracts/${c.id}`} className="attn-i warn"><b>Notice due</b> {c.category}: by {dateFmt(noticeDeadline(c, t))}</Link>)}
          {review.map((c) => <Link key={c.id} to={`/contracts/${c.id}`} className="attn-i"><b>{c.status === 'draft' ? 'Draft' : 'In legal review'}</b> {c.category}</Link>)}
          {missing.map((m) => <span key={m} className="attn-i gap"><b>Missing</b> {m}: no contract on file</span>)}
        </div>
      )}

      <label className="check"><input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} /> Show types with no contract</label>

      {TAXONOMY.map((g) => {
        const gcs = cs.filter((c) => g.types.includes(c.category));
        if (!gcs.length && !showEmpty) return null;
        const gSpend = gcs.reduce((s, c) => s + monthlyAt(ds, c, fid, t), 0);
        const collapsed = open[g.group] === false;
        return (
          <section key={g.group} className="group">
            <button className="group-h" onClick={() => setOpen({ ...open, [g.group]: collapsed })} aria-expanded={!collapsed}>
              <span>{collapsed ? '▸' : '▾'} {g.group}</span>
              <span className="muted small">{gcs.length} contract{gcs.length === 1 ? '' : 's'}{gSpend ? ` · ${money(Math.round(gSpend))}/mo` : ''}</span>
            </button>
            {!collapsed && g.types.map((type) => {
              const tcs = gcs.filter((c) => c.category === type);
              if (!tcs.length && !showEmpty) return null;
              return (
                <div key={type} className="type-row">
                  <div className="type-name">{type}</div>
                  <div className="type-items">
                    {tcs.length === 0 ? <span className={`small ${REQUIRED_TYPES.includes(type) ? 'gap-t' : 'muted'}`}>{REQUIRED_TYPES.includes(type) ? 'Required, none on file' : 'None'}</span> : tcs.map((c) => <ContractRow key={c.id} c={c} fid={fid} />)}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

function ContractRow({ c, fid }: { c: Contract; fid: string }) {
  const { ds } = useStore();
  const t = today();
  const v = ds.vendors.find((x) => x.id === c.vendor_id)!;
  const terms = applicableTerms(ds, c.vendor_id, fid, t).rows.filter((r) => r.contract.id === c.id);
  const lapsed = isLapsed(c, t);
  const shared = new Set(ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id)).size;
  return (
    <Link to={`/contracts/${c.id}`} className={`svc ${lapsed ? 'lapsed' : ''}`}>
      <div className="svc-main">
        <div className="svc-vendor-b">{v.name}{c.is_master && <span className="pill">Master · {shared} facilities</span>}</div>
        <div className="small muted">{Object.entries(c.attributes).slice(0, 2).map(([k, val]) => `${k}: ${val}`).join(' · ')}</div>
      </div>
      <div className="svc-price small">
        {c.has_cost ? terms.slice(0, 2).map((r) => <div key={r.term.id}>{rateFmt(rateOn(r.term, t))} {r.term.unit}{r.term.escalator_pct ? <span className="muted"> · +{r.term.escalator_pct}%/yr</span> : null}</div>) : <span className="muted">No cost</span>}
      </div>
      <div className="svc-end small">
        {lapsed ? <span className="pill r-mismatch">Lapsed</span> : <StatusPill s={c.status} />}
        <div className="muted">{c.expiry_date ? (lapsed ? `Ended ${dateFmt(c.expiry_date)}` : `${c.auto_renew ? 'Renews' : 'Ends'} ${dateFmt(nextExpiry(c, t))}`) : 'No end date'}</div>
      </div>
    </Link>
  );
}
