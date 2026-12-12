import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { Page, Stat, ResultPill } from '../components/ui';
import { money, monthlyEstimate, noticeDeadline, nextExpiry, today, daysBetween, dateFmt, isInForce } from '../lib/pricing';

export default function Dashboard() {
  const { ds } = useStore();
  const t = today();
  const facName = (id: string) => ds.facilities.find((f) => f.id === id)?.name ?? '';
  const venName = (id: string) => ds.vendors.find((v) => v.id === id)?.name ?? '';

  let monthly = 0;
  for (const c of ds.contracts.filter((c) => isInForce(c, t))) {
    const facs = ds.scopes.filter((s) => s.contract_id === c.id).map((s) => s.facility_id);
    for (const f of new Set(facs)) {
      const terms = ds.terms.filter((x) => x.contract_id === c.id && (x.facility_id === null || x.facility_id === f));
      const specific = new Set(terms.filter((x) => x.facility_id === f).map((x) => x.description.split(',')[0]));
      for (const term of terms) if (!(term.facility_id === null && specific.has(term.description.split(',')[0]))) monthly += monthlyEstimate(term, t);
    }
  }
  const flagged = ds.checks.filter((c) => c.result !== 'match');
  const upcoming = ds.contracts
    .map((c) => ({ c, n: noticeDeadline(c, t) }))
    .filter((x) => x.n && daysBetween(t, x.n) <= 120 && x.c.status !== 'terminated')
    .sort((a, b) => a.n!.localeCompare(b.n!));
  const review = ds.contracts.filter((c) => c.status === 'under_review' || c.status === 'draft');

  return (
    <Page title="Dashboard" sub={`${ds.facilities.length} facilities, ${ds.lines.length} service lines, ${ds.vendors.length} vendors`}>
      <div className="stats">
        <Stat label="Contracts on file" value={ds.contracts.length} />
        <Stat label="Expected monthly contracted spend" value={money(Math.round(monthly))} />
        <Stat label="Flagged invoices" value={flagged.length} tone={flagged.length ? 'bad' : 'good'} />
        <Stat label="Notice deadlines in 120 days" value={upcoming.length} tone={upcoming.length ? 'warn' : undefined} />
        <Stat label="Awaiting legal review" value={review.length} />
      </div>
      <div className="grid2">
        <section className="card">
          <h2>Flagged invoices</h2>
          {flagged.length === 0 ? <p className="muted">None.</p> : (
            <table><thead><tr><th>Invoice</th><th>Facility</th><th className="n">Variance</th><th>Result</th></tr></thead><tbody>
              {flagged.map((c) => (
                <tr key={c.id}><td>{c.invoice_number}<div className="small muted">{venName(c.vendor_id)}</div></td><td>{facName(c.facility_id)}</td><td className="n">{money(c.variance)}</td><td><ResultPill r={c.result} /></td></tr>
              ))}
            </tbody></table>
          )}
          <Link to="/checks">Open the invoice check log</Link>
        </section>
        <section className="card">
          <h2>Upcoming notice deadlines</h2>
          <table><thead><tr><th>Contract</th><th>Notice by</th><th>Term ends</th></tr></thead><tbody>
            {upcoming.map(({ c, n }) => {
              const d = daysBetween(t, n!);
              return (
                <tr key={c.id}>
                  <td><Link to={`/contracts/${c.id}`}>{c.title}</Link><div className="small muted">{venName(c.vendor_id)}</div></td>
                  <td><span className={`pill ${d < 0 ? 'r-mismatch' : d < 45 ? 'st-under_review' : ''}`}>{d < 0 ? 'Passed' : `${d} days`}</span><div className="small muted">{dateFmt(n)}</div></td>
                  <td>{dateFmt(nextExpiry(c, t))}<div className="small muted">{c.auto_renew ? 'Auto renews' : 'Ends'}</div></td>
                </tr>
              );
            })}
          </tbody></table>
          <Link to="/renewals">All renewals</Link>
        </section>
      </div>
    </Page>
  );
}
