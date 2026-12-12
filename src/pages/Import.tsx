import { useState } from 'react';
import { Page } from '../components/ui';

/** Illustrates moving records out of the current documentation tool. Example rows are fictional. */
const ROWS = [
  { src: { company: 'Riverbend Demo Rehab & Nursing', layout: 'Trash', name: 'ACME', cost: '$618.45', notes: '5% Annual Increase. No surcharges (overages, fuel fees etc.)', freq: '5x/wk', end: '09/02/2028' },
    out: { vendor: 'Acme Sample Waste Services', vendorNote: 'Matched existing vendor (old spelling "ACME")', rate: '$618.45', unit: 'per month', unitSure: false, escalator: '5% yearly', extra: 'Rule: reject surcharges, overages and fuel fees', end: 'Sep 2, 2028' } },
  { src: { company: 'Cedar Hollow Sample Healthcare', layout: 'Trash', name: 'Greenline Enviromental', cost: '$185 per pull', notes: '3% increase every Jan', freq: '3x/wk', end: '12/31/2027' },
    out: { vendor: 'Greenline Demo Environmental', vendorNote: 'Merged misspelling "Enviromental"', rate: '$185.00', unit: 'per pickup', unitSure: true, escalator: '3% each January', extra: '', end: 'Dec 31, 2027' } },
  { src: { company: 'Maple Grove Sample Care Center', layout: 'Medical Director', name: 'Dr. Alex Placeholder', cost: '$2,000', notes: 'Compensation (Monthly). Hours 10-12', freq: '', end: '09/10/2026' },
    out: { vendor: 'Dr. Alex Placeholder, MD', vendorNote: 'New physician record', rate: '$2,000.00', unit: 'per month', unitSure: true, escalator: 'None', extra: 'Ended Sep 10, 2026: flagged as lapsed for legal', end: 'Sep 10, 2026' } },
  { src: { company: 'Willow Park Sample Nursing', layout: 'Utility Supply Agreements', name: 'Brightline Energy', cost: '0.0945', notes: 'fixed rate per kwh, 24 mo', freq: '', end: '05/31/2027' },
    out: { vendor: 'Brightline Demo Energy', vendorNote: 'Matched existing vendor', rate: '$0.0945', unit: 'per kWh', unitSure: true, escalator: 'None (fixed 24 months)', extra: '', end: 'May 31, 2027' } },
];

export default function Import() {
  const [ok, setOk] = useState<Record<number, boolean>>({});
  return (
    <Page title="Import from the current system" sub="How existing records would move over: each record keeps its facility, contract type and PDF, and the free-text cost and notes become structured pricing AP can check invoices against.">
      <div className="steps">
        <div><b>1. Export</b><span className="small muted">Export each contract type from the current tool, with attachments.</span></div>
        <div><b>2. Match</b><span className="small muted">Facilities and contract types map one to one. Vendor names are matched and misspellings merged.</span></div>
        <div><b>3. Structure</b><span className="small muted">Costs, units and escalators are read out of the cost and notes fields.</span></div>
        <div><b>4. Confirm</b><span className="small muted">Anything uncertain goes to a review queue, like the first row below.</span></div>
      </div>
      {ROWS.map((r, i) => (
        <div key={i} className="card imp">
          <div>
            <div className="small muted">Current record · {r.src.company} › {r.src.layout}</div>
            <dl className="dl tight">
              <dt>Name</dt><dd>{r.src.name}</dd>
              <dt>Cost</dt><dd>{r.src.cost}</dd>
              {r.src.freq && <><dt>Frequency</dt><dd>{r.src.freq}</dd></>}
              <dt>Notes</dt><dd>{r.src.notes}</dd>
              <dt>End date</dt><dd>{r.src.end}</dd>
            </dl>
          </div>
          <div className="arrow">→</div>
          <div>
            <div className="small muted">In the portal</div>
            <dl className="dl tight">
              <dt>Vendor</dt><dd><b>{r.out.vendor}</b><div className="small muted">{r.out.vendorNote}</div></dd>
              <dt>Rate</dt><dd>{r.out.rate} <span className={r.out.unitSure ? '' : 'unsure'}>{r.out.unit}</span>{!r.out.unitSure && <div className="small unsure-t">Unit not stated in the old record. Please confirm.</div>}</dd>
              <dt>Escalator</dt><dd>{r.out.escalator}</dd>
              {r.out.extra && <><dt>Also</dt><dd>{r.out.extra}</dd></>}
              <dt>End date</dt><dd>{r.out.end}</dd>
            </dl>
            {!r.out.unitSure && (ok[i] ? <p className="ok small">Confirmed as per month.</p> : <button className="btn ghost" onClick={() => setOk({ ...ok, [i]: true })}>Confirm per month</button>)}
          </div>
        </div>
      ))}
      <p className="small muted">Example rows are fictional and show the approach. A real import would run once over the full export, with a review queue for anything the parser isn't sure about.</p>
    </Page>
  );
}
