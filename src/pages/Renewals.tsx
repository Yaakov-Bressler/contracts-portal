import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { Page, StatusPill } from '../components/ui';
import { dateFmt, daysBetween, nextExpiry, noticeDeadline, today } from '../lib/pricing';

export default function Renewals() {
  const { ds } = useStore();
  const t = today();
  const ven = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';
  const rows = ds.contracts
    .filter((c) => c.expiry_date && c.status !== 'terminated')
    .map((c) => ({ c, e: nextExpiry(c, t)!, n: noticeDeadline(c, t) }))
    .sort((a, b) => (a.n ?? a.e).localeCompare(b.n ?? b.e));
  return (
    <Page title="Renewals and expirations" sub="The notice date is the last day to cancel or renegotiate before a contract renews or ends. Sorted by what's due first.">
      <div className="card scroll">
        <table>
          <thead><tr><th>Contract</th><th>Status</th><th>Notice by</th><th>Term ends</th><th>What happens</th></tr></thead>
          <tbody>{rows.map(({ c, e, n }) => {
            const d = n ? daysBetween(t, n) : null;
            return (
              <tr key={c.id}>
                <td><Link to={`/contracts/${c.id}`}><b>{c.title}</b></Link><div className="small muted">{ven(c.vendor_id)}</div></td>
                <td><StatusPill s={c.status} /></td>
                <td>{d == null ? '—' : <span className={`pill ${d < 0 ? 'r-mismatch' : d < 45 ? 'st-under_review' : ''}`}>{d < 0 ? 'Passed' : `in ${d} days`}</span>}<div className="small muted">{dateFmt(n)}</div></td>
                <td>{dateFmt(e)}</td>
                <td>{c.auto_renew ? `Auto renews for ${c.renewal_term_months} months` : <b>Ends, no auto renew</b>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Page>
  );
}
