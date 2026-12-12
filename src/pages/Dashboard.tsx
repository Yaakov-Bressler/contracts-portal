import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { Page, Stat, ResultPill } from '../components/ui';
import { TAXONOMY, REQUIRED_TYPES, groupOfType } from '../taxonomy';
import { money, monthlyTotal, noticeDeadline, today, daysBetween, dateFmt, isLapsed } from '../lib/pricing';

export default function Dashboard() {
  const { ds, user } = useStore();
  if (ds.facilities.length === 0) return <GetStarted admin={user?.role === 'admin'} />;
  return <Overview />;
}

function GetStarted({ admin }: { admin: boolean }) {
  return (
    <Page title="Your database is empty. Here is how to fill it." sub="Three steps, in this order. Each one can be done by hand or from a spreadsheet.">
      <div className="steps-grid">
        <section className="card"><h2>1. Add your facilities</h2><p>Every building and entity, with its service lines (SNF, ALF, IRF) and bed counts.</p>{admin ? <Link className="btn" to="/admin/facilities">Add facilities</Link> : <p className="muted small">An admin does this.</p>}</section>
        <section className="card"><h2>2. Add contracts</h2><p>One at a time with the form, or many at once from a CSV export of your current system.</p>{admin && <Link className="btn" to="/admin/import">Import from a spreadsheet</Link>} <Link className="btn ghost" to="/contracts/new">Add one contract</Link></section>
        <section className="card"><h2>3. Invite your team</h2><p>AP and legal sign up on the login page. They get access once an admin gives them a role.</p>{admin && <Link className="btn ghost" to="/admin/users">Manage users</Link>}</section>
      </div>
    </Page>
  );
}

function Overview() {
  const { ds } = useStore();
  const t = today();
  const facName = (id: string) => ds.facilities.find((f) => f.id === id)?.name ?? '';
  const venName = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';
  const where = (cid: string) => { const fs = ds.scopes.filter((s) => s.contract_id === cid); return fs.length > 1 ? `${fs.length} facilities` : facName(fs[0]?.facility_id); };

  const spendByGroup = TAXONOMY.map((g) => ({ g: g.group, v: ds.contracts.filter((c) => groupOfType(c.category) === g.group).reduce((s, c) => s + monthlyTotal(ds, c, t), 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const monthly = spendByGroup.reduce((s, x) => s + x.v, 0);
  const lapsed = ds.contracts.filter((c) => isLapsed(c, t));
  const notice = ds.contracts.filter((c) => !isLapsed(c, t) && c.status !== 'terminated' && !c.decision).map((c) => ({ c, n: noticeDeadline(c, t) })).filter((x) => x.n && daysBetween(t, x.n) >= 0 && daysBetween(t, x.n) <= 60).sort((a, b) => a.n!.localeCompare(b.n!));
  const flagged = ds.checks.filter((c) => c.result !== 'match');
  const caught = flagged.reduce((s, c) => s + Math.max(0, c.variance), 0);
  const gaps = ds.facilities.filter((f) => f.entity_type === 'Facility').flatMap((f) => REQUIRED_TYPES.filter((rt) => !ds.contracts.some((c) => c.category === rt && ds.scopes.some((s) => s.contract_id === c.id && s.facility_id === f.id))).map((rt) => ({ f, rt })));

  return (
    <Page title={`${lapsed.length} lapsed contracts and ${notice.length} notice deadlines in the next 60 days need a decision`} sub={`${ds.facilities.length} entities · ${ds.contracts.length} contracts · ${ds.vendors.length} vendors`}>
      <div className="stats">
        <Stat label="Expected monthly contracted spend" value={money(Math.round(monthly))} />
        <Stat label="Lapsed, still in use" value={lapsed.length} tone={lapsed.length ? 'bad' : 'good'} />
        <Stat label="Notice due in 60 days, undecided" value={notice.length} tone={notice.length ? 'warn' : undefined} />
        <Stat label="Overbilling caught by AP" value={money(caught)} tone="good" />
        <Stat label="Required contracts missing" value={gaps.length} tone={gaps.length ? 'warn' : undefined} />
      </div>
      <div className="grid2">
        <section className="card">
          <h2>Where the money goes (per month)</h2>
          {spendByGroup.map((x) => (
            <div key={x.g} className="hbar"><span className="hbar-l">{x.g}</span><span className="bar"><span style={{ width: `${(x.v / spendByGroup[0].v) * 100}%` }} /></span><span className="hbar-v">{money(Math.round(x.v))}</span></div>
          ))}
        </section>
        <section className="card">
          <h2 className="bad-h">Lapsed contracts</h2>
          <table><tbody>{lapsed.map((c) => (
            <tr key={c.id}><td><Link to={`/contracts/${c.id}`}>{c.category}</Link><div className="small muted">{venName(c.vendor_id)} · {where(c.id)}</div></td><td className="small">Ended {dateFmt(c.expiry_date)}</td></tr>
          ))}</tbody></table>
          <Link to="/renewals">Open renewals</Link>
        </section>
        <section className="card">
          <h2>Notice deadlines, next 60 days</h2>
          <table><tbody>{notice.slice(0, 8).map(({ c, n }) => (
            <tr key={c.id}><td><Link to={`/contracts/${c.id}`}>{c.category}</Link><div className="small muted">{venName(c.vendor_id)} · {where(c.id)}</div></td><td className="small"><span className="pill st-under_review">{daysBetween(t, n!)} days</span><div className="muted">{dateFmt(n)}</div></td></tr>
          ))}</tbody></table>
        </section>
        <section className="card">
          <h2>Flagged invoices</h2>
          <table><tbody>{flagged.map((c) => (
            <tr key={c.id}><td>{c.invoice_number}<div className="small muted">{venName(c.vendor_id)} · {facName(c.facility_id)}</div></td><td className="n">{money(c.variance)}</td><td><ResultPill r={c.result} /></td></tr>
          ))}</tbody></table>
          <h2 style={{ marginTop: 16 }}>Required contracts missing</h2>
          <ul className="plain">{gaps.map(({ f, rt }) => <li key={f.id + rt}><Link to={`/contracts?f=${f.id}`}>{f.name}</Link><span className="small muted">{rt}</span></li>)}</ul>
        </section>
      </div>
    </Page>
  );
}
