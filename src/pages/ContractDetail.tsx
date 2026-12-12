import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore, can, uid } from '../store';
import { Page, StatusPill } from '../components/ui';
import { CONTRACT_STATUSES, CONTRACT_TYPE_LABEL, STATUS_LABEL, type ContractStatus } from '../types';
import { dateFmt, money, nextExpiry, noticeDeadline, rateFmt, rateOn, today } from '../lib/pricing';

export default function ContractDetail() {
  const { id } = useParams();
  const { ds, user, updateContract, addNote } = useStore();
  const [note, setNote] = useState('');
  const c = ds.contracts.find((x) => x.id === id);
  if (!c) return <Page title="Not found"><Link to="/contracts">Back to contracts</Link></Page>;
  const t = today();
  const vendor = ds.vendors.find((v) => v.id === c.vendor_id)!;
  const scopes = ds.scopes.filter((s) => s.contract_id === c.id);
  const terms = ds.terms.filter((x) => x.contract_id === c.id);
  const notes = ds.notes.filter((n) => n.contract_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const editable = can.editContracts(user!.role);
  const facName = (fid: string) => ds.facilities.find((f) => f.id === fid)?.name ?? '';
  const lineName = (lid: string | null) => (lid ? ds.lines.find((l) => l.id === lid)?.line_type : null);

  return (
    <Page title={c.title} sub={<><StatusPill s={c.status} /> {CONTRACT_TYPE_LABEL[c.contract_type]} · {c.category}</>} actions={<Link to="/contracts">All contracts</Link>}>
      <div className="grid2">
        <section className="card">
          <h2>Parties and terms</h2>
          <dl className="dl">
            <dt>Our side</dt><dd>{ds.organization.name}</dd>
            <dt>Counterparty</dt><dd><Link to={`/vendors/${vendor.id}`}>{vendor.name}</Link>{c.counterparty_signer && <div className="small muted">Signed by {c.counterparty_signer}</div>}</dd>
            <dt>Effective</dt><dd>{dateFmt(c.effective_date)}</dd>
            <dt>Current term ends</dt><dd>{dateFmt(nextExpiry(c, t))}{c.expiry_date && nextExpiry(c, t) !== c.expiry_date && <div className="small muted">Original end {dateFmt(c.expiry_date)}</div>}</dd>
            <dt>Renewal</dt><dd>{c.auto_renew ? `Auto renews for ${c.renewal_term_months} months` : 'Does not auto renew'}</dd>
            <dt>Notice</dt><dd>{c.notice_days != null ? `${c.notice_days} days, by ${dateFmt(noticeDeadline(c, t))}` : 'n/a'}</dd>
            <dt>Legal owner</dt><dd>{c.legal_owner ?? 'Unassigned'}</dd>
            <dt>Document</dt><dd>{c.document_name ? <span className="doc">{c.document_name}</span> : <span className="muted">None uploaded</span>}<div className="small muted">Sample placeholder. The full version stores the signed PDF.</div></dd>
          </dl>
          <p>{c.summary}</p>
          {editable && (
            <label>Status
              <select value={c.status} onChange={(e) => {
                const s = e.target.value as ContractStatus;
                updateContract({ ...c, status: s });
                addNote({ id: uid(), contract_id: c.id, author: user!.name, body: `Status changed to ${STATUS_LABEL[s]}`, created_at: new Date().toISOString() });
              }}>{CONTRACT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
            </label>
          )}
        </section>
        <section className="card">
          <h2>Coverage</h2>
          <ul className="plain">{scopes.map((s) => <li key={s.id}><Link to={`/facilities/${s.facility_id}`}>{facName(s.facility_id)}</Link>{lineName(s.service_line_id) && <span className="pill">{lineName(s.service_line_id)} only</span>}</li>)}</ul>
          <h2>Pricing</h2>
          {!c.has_cost ? <p className="muted">No cost. Any invoice from this counterparty under this agreement should be questioned.</p> : (
            <div className="scroll"><table>
              <thead><tr><th>Charge</th><th className="n">Base rate</th><th className="n">Rate today</th><th>Escalator / cap</th></tr></thead>
              <tbody>{terms.map((x) => (
                <tr key={x.id}>
                  <td>{x.description}<div className="small muted">{x.facility_id ? `Only ${facName(x.facility_id)}` : 'All covered facilities'} · {x.frequency}</div></td>
                  <td className="n">{rateFmt(x.rate)}<div className="small muted">{x.unit}</div></td>
                  <td className="n"><b>{rateFmt(rateOn(x, t))}</b></td>
                  <td className="small">{x.escalator_pct ? `${x.escalator_pct}% each ${dateFmt(x.start_date).replace(/, \d+$/, '')}` : 'None'}{x.monthly_cap != null && <div>Cap {money(x.monthly_cap)}/month</div>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </div>
      <section className="card">
        <h2>Notes</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; addNote({ id: uid(), contract_id: c.id, author: user!.name, body: note.trim(), created_at: new Date().toISOString() }); setNote(''); }}>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for legal or AP" />
          <button className="btn">Add note</button>
        </form>
        <ul className="notes">{notes.map((n) => <li key={n.id}><div>{n.body}</div><div className="small muted">{n.author} · {dateFmt(n.created_at)}</div></li>)}</ul>
      </section>
    </Page>
  );
}
