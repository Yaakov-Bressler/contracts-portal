import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, can, uid } from '../store';
import { Page, StatusPill } from '../components/ui';
import { DECISIONS, DECISION_LABEL, type Contract, type Decision } from '../types';
import { groupOfType } from '../taxonomy';
import { dateFmt, daysBetween, isLapsed, money, monthlyTotal, nextExpiry, noticeDeadline, today } from '../lib/pricing';

export default function Renewals() {
  const { ds, user, updateContract, addNote } = useStore();
  const [window, setWindow] = useState(120);
  const [owner, setOwner] = useState('');
  const t = today();
  const ven = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';
  const where = (c: Contract) => {
    const fs = new Set(ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id));
    return fs.size > 1 ? `${fs.size} facilities` : ds.facilities.find((f) => fs.has(f.id))?.name ?? '';
  };
  const owners = [...new Set(ds.contracts.map((c) => c.legal_owner).filter(Boolean))] as string[];
  const mine = (c: Contract) => !owner || c.legal_owner === owner;
  const lapsed = ds.contracts.filter((c) => isLapsed(c, t) && mine(c));
  const upcoming = ds.contracts
    .filter((c) => c.expiry_date && c.status !== 'terminated' && !isLapsed(c, t) && mine(c))
    .map((c) => ({ c, n: noticeDeadline(c, t)!, e: nextExpiry(c, t)! }))
    .filter((x) => daysBetween(t, x.n) <= window)
    .sort((a, b) => a.n.localeCompare(b.n));
  const editable = can.editContracts(user!.role);

  const decide = (c: Contract, d: string) => {
    if (!d) return;
    updateContract({ ...c, decision: d as Decision, decision_owner: user!.name });
    addNote({ id: uid(), contract_id: c.id, author: user!.name, body: `Renewal decision: ${DECISION_LABEL[d as Decision]}`, created_at: new Date().toISOString() });
  };
  const DecisionCell = ({ c }: { c: Contract }) =>
    editable ? (
      <select value={c.decision ?? ''} onChange={(e) => decide(c, e.target.value)} aria-label="Decision">
        <option value="">Decide…</option>
        {DECISIONS.map((d) => <option key={d} value={d}>{DECISION_LABEL[d]}</option>)}
      </select>
    ) : c.decision ? <span>{DECISION_LABEL[c.decision]}</span> : <span className="muted">Not decided</span>;

  return (
    <Page title="Renewals and expirations" sub="Lapsed contracts first, then notice deadlines in order. Legal records a decision on each so nothing renews or lapses by accident.">
      <div className="filters">
        <select value={window} onChange={(e) => setWindow(+e.target.value)}><option value={60}>Notice in 60 days</option><option value={120}>Notice in 120 days</option><option value={365}>Notice in 12 months</option></select>
        <select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">All legal owners</option>{owners.map((o) => <option key={o}>{o}</option>)}</select>
      </div>

      <section className="card">
        <h2 className="bad-h">Lapsed: ended, no auto renew, still in use ({lapsed.length})</h2>
        {lapsed.length === 0 ? <p className="muted">None.</p> : (
          <div className="scroll"><table>
            <thead><tr><th>Contract</th><th>Where</th><th>Ended</th><th className="n">Monthly</th><th>Decision</th></tr></thead>
            <tbody>{lapsed.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/contracts/${c.id}`}><b>{c.category}</b></Link><div className="small muted">{ven(c.vendor_id)} · {groupOfType(c.category)}</div></td>
                <td>{where(c)}</td>
                <td>{dateFmt(c.expiry_date)}<div className="small muted">{daysBetween(c.expiry_date!, t)} days ago</div></td>
                <td className="n">{c.has_cost ? money(Math.round(monthlyTotal(ds, { ...c, expiry_date: null }, t))) : 'No cost'}</td>
                <td><DecisionCell c={c} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section className="card">
        <h2>Coming up ({upcoming.length})</h2>
        <div className="scroll"><table>
          <thead><tr><th>Contract</th><th>Where</th><th>Notice by</th><th>Term ends</th><th>If nobody acts</th><th>Owner</th><th>Decision</th></tr></thead>
          <tbody>{upcoming.map(({ c, n, e }) => {
            const d = daysBetween(t, n);
            return (
              <tr key={c.id}>
                <td><Link to={`/contracts/${c.id}`}><b>{c.category}</b></Link> <StatusPill s={c.status} /><div className="small muted">{ven(c.vendor_id)}</div></td>
                <td>{where(c)}</td>
                <td><span className={`pill ${d < 0 ? 'r-mismatch' : d < 30 ? 'st-under_review' : ''}`}>{d < 0 ? 'Passed' : `in ${d} days`}</span><div className="small muted">{dateFmt(n)}</div></td>
                <td>{dateFmt(e)}</td>
                <td className="small">{c.auto_renew ? `Renews ${c.renewal_term_months} months` : <b>Ends</b>}</td>
                <td className="small">{c.legal_owner}</td>
                <td><DecisionCell c={c} /></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      </section>
    </Page>
  );
}
