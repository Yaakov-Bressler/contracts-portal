import type { Dataset, Facility, ServiceLine, Vendor, Contract, ContractScope, PriceTerm, ContractNote, InvoiceCheck, LineType } from './types';

// All names below are fictional sample data.
const FACILITY_NAMES: [string, string, string, LineType[]][] = [
  ['Maple Grove Sample Care Center', 'Springfield', 'Northeast', ['SNF', 'ALF']],
  ['Riverbend Demo Rehab & Nursing', 'Riverton', 'Northeast', ['SNF', 'IRF']],
  ['Cedar Hollow Sample Healthcare', 'Fairview', 'Midwest', ['SNF']],
  ['Lakeside Example Senior Living', 'Lakeview', 'Midwest', ['ALF', 'Memory Care']],
  ['Pinecrest Demo Health Campus', 'Greenville', 'South', ['SNF', 'ALF', 'IRF']],
  ['Willow Park Sample Nursing', 'Oakdale', 'South', ['SNF']],
  ['Summit Example Care & Rehab', 'Hillcrest', 'West', ['SNF', 'Memory Care']],
  ['Harbor View Demo Living', 'Bayport', 'West', ['ALF']],
];
const STATES: Record<string, string> = { Northeast: 'NJ', Midwest: 'OH', South: 'GA', West: 'AZ' };

export function buildSeed(): Dataset {
  const facilities: Facility[] = FACILITY_NAMES.map(([name, city, region], i) => ({
    id: `f${i + 1}`, code: `FAC-${String(101 + i)}`, name, city, state: STATES[region], region,
  }));
  const lines: ServiceLine[] = [];
  FACILITY_NAMES.forEach(([, , , types], i) =>
    types.forEach((t, j) => lines.push({ id: `l${i + 1}-${j + 1}`, facility_id: `f${i + 1}`, line_type: t, beds: [120, 60, 24, 32][j] ?? 30 })),
  );

  const vendors: Vendor[] = [
    { id: 'v1', name: 'Acme Sample Waste Services', category: 'Trash', contact_name: 'Pat Example', contact_email: 'billing@acme-waste.example', phone: '555-0101' },
    { id: 'v2', name: 'BioSafe Demo Medical Waste', category: 'Medical waste', contact_name: 'Jordan Sample', contact_email: 'ar@biosafe.example', phone: '555-0102' },
    { id: 'v3', name: 'Dr. Alex Placeholder, MD (Sample)', category: 'Medical director', contact_name: 'Alex Placeholder', contact_email: 'office@placeholder-md.example', phone: '555-0103' },
    { id: 'v4', name: 'Dr. Sam Fictional, DO (Sample)', category: 'Medical director', contact_name: 'Sam Fictional', contact_email: 'sam@fictional-do.example', phone: '555-0104' },
    { id: 'v5', name: 'Metro Example General Hospital', category: 'Hospital transfer', contact_name: 'Transfer Desk', contact_email: 'transfers@metro-hospital.example', phone: '555-0105' },
    { id: 'v6', name: 'CleanLinen Sample Co.', category: 'Laundry & linen', contact_name: 'Robin Demo', contact_email: 'invoices@cleanlinen.example', phone: '555-0106' },
    { id: 'v7', name: 'PestAway Demo Inc.', category: 'Pest control', contact_name: 'Casey Test', contact_email: 'ap@pestaway.example', phone: '555-0107' },
    { id: 'v8', name: 'RxCare Sample Pharmacy', category: 'Pharmacy', contact_name: 'Morgan Example', contact_email: 'billing@rxcare.example', phone: '555-0108' },
    { id: 'v9', name: 'MobileView Demo Imaging', category: 'Mobile x-ray', contact_name: 'Drew Sample', contact_email: 'ar@mobileview.example', phone: '555-0109' },
    { id: 'v10', name: 'LiftRight Sample Elevator Co.', category: 'Elevator maintenance', contact_name: 'Quinn Demo', contact_email: 'service@liftright.example', phone: '555-0110' },
    { id: 'v11', name: 'CoolAir Demo HVAC', category: 'HVAC maintenance', contact_name: 'Riley Test', contact_email: 'ap@coolair.example', phone: '555-0111' },
    { id: 'v12', name: 'Dr. Jamie Sample, MD (Sample)', category: 'Psychiatry', contact_name: 'Jamie Sample', contact_email: 'office@jamie-md.example', phone: '555-0112' },
  ];

  const contracts: Contract[] = [];
  const scopes: ContractScope[] = [];
  const terms: PriceTerm[] = [];
  let sid = 0, tid = 0;
  const add = (c: Contract, facs: string[], t: Omit<PriceTerm, 'id' | 'contract_id'>[]) => {
    contracts.push(c);
    facs.forEach((f) => scopes.push({ id: `s${++sid}`, contract_id: c.id, facility_id: f, service_line_id: null }));
    t.forEach((x) => terms.push({ ...x, id: `t${++tid}`, contract_id: c.id }));
  };
  const base = { counterparty_signer: '', document_name: null, document_path: null, summary: '' };

  // 1. Trash: one master agreement covering 6 facilities, per-facility pickup rates, 3% escalator.
  add({ ...base, id: 'c1', title: 'Solid waste master services agreement', contract_type: 'service', category: 'Trash', vendor_id: 'v1', counterparty_signer: 'Pat Example, VP Sales', status: 'active', effective_date: '2024-01-01', expiry_date: '2027-03-31', auto_renew: true, renewal_term_months: 12, notice_days: 90, has_cost: true, document_name: 'Acme_MSA_2024_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Weekly dumpster pickup. Rates escalate 3% every January 1. Extra pickups billed per occurrence.' },
    ['f1', 'f2', 'f3', 'f5', 'f6', 'f7'],
    [
      { facility_id: null, description: 'Scheduled dumpster pickup (8 yd)', rate: 185, unit: 'per pickup', frequency: 'weekly', expected_quantity: 4, monthly_cap: null, escalator_pct: 3, start_date: '2024-01-01' },
      { facility_id: 'f5', description: 'Scheduled dumpster pickup (8 yd), large campus', rate: 210, unit: 'per pickup', frequency: 'weekly', expected_quantity: 8, monthly_cap: null, escalator_pct: 3, start_date: '2024-01-01' },
      { facility_id: null, description: 'Extra pickup', rate: 95, unit: 'per pickup', frequency: 'per occurrence', expected_quantity: 1, monthly_cap: null, escalator_pct: 3, start_date: '2024-01-01' },
    ]);
  // 2. Trash for the two others, expiring soon.
  add({ ...base, id: 'c2', title: 'Waste hauling agreement, Lakeside & Harbor View', contract_type: 'service', category: 'Trash', vendor_id: 'v1', status: 'active', effective_date: '2023-02-01', expiry_date: '2027-01-31', auto_renew: false, renewal_term_months: null, notice_days: 30, has_cost: true, document_name: 'Acme_Lakeside_Harbor_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Flat monthly fee. Expires Jan 31 2027, no auto renew.' },
    ['f4', 'f8'],
    [{ facility_id: null, description: 'Monthly service, 2 pickups/week', rate: 1450, unit: 'per month', frequency: 'monthly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: '2023-02-01' }]);
  // 3. Medical waste, all facilities, per-lb with monthly cap.
  add({ ...base, id: 'c3', title: 'Regulated medical waste disposal agreement', contract_type: 'service', category: 'Medical waste', vendor_id: 'v2', counterparty_signer: 'Jordan Sample, Account Manager', status: 'active', effective_date: '2025-07-01', expiry_date: '2028-06-30', auto_renew: true, renewal_term_months: 12, notice_days: 60, has_cost: true, document_name: 'BioSafe_RMW_2025_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Per-pound pricing with a monthly cap per facility, plus sharps containers. 2.5% escalator on July 1.' },
    facilities.map((f) => f.id),
    [
      { facility_id: null, description: 'Regulated medical waste', rate: 0.62, unit: 'per lb', frequency: 'monthly', expected_quantity: 900, monthly_cap: 750, escalator_pct: 2.5, start_date: '2025-07-01' },
      { facility_id: null, description: 'Sharps container exchange', rate: 14.5, unit: 'per container', frequency: 'monthly', expected_quantity: 20, monthly_cap: null, escalator_pct: 2.5, start_date: '2025-07-01' },
    ]);
  // 4-6. Physician agreements: stipends and one no-cost.
  add({ ...base, id: 'c4', title: 'Medical director agreement, Maple Grove & Riverbend', contract_type: 'physician', category: 'Medical director', vendor_id: 'v3', counterparty_signer: 'Alex Placeholder, MD', status: 'active', effective_date: '2025-01-01', expiry_date: '2026-12-31', auto_renew: true, renewal_term_months: 12, notice_days: 60, has_cost: true, document_name: 'MedDir_Placeholder_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Monthly stipend per facility. Requires monthly time logs. Auto renews Jan 1.' },
    ['f1', 'f2'],
    [{ facility_id: null, description: 'Medical director stipend', rate: 3500, unit: 'per month', frequency: 'monthly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: '2025-01-01' }]);
  add({ ...base, id: 'c5', title: 'Medical director agreement, Pinecrest campus', contract_type: 'physician', category: 'Medical director', vendor_id: 'v4', counterparty_signer: 'Sam Fictional, DO', status: 'under_review', effective_date: '2024-03-01', expiry_date: '2027-02-28', auto_renew: false, renewal_term_months: null, notice_days: 90, has_cost: true, document_name: 'MedDir_Fictional_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Stipend plus hourly rate above 10 hours. Under review for FMV before renewal.' },
    ['f5'],
    [
      { facility_id: null, description: 'Medical director stipend', rate: 4000, unit: 'per month', frequency: 'monthly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: '2024-03-01' },
      { facility_id: null, description: 'Additional hours over 10/month', rate: 175, unit: 'per hour', frequency: 'per occurrence', expected_quantity: 2, monthly_cap: 1750, escalator_pct: 0, start_date: '2024-03-01' },
    ]);
  add({ ...base, id: 'c6', title: 'Attending physician privileges agreement', contract_type: 'physician', category: 'Attending physician', vendor_id: 'v4', counterparty_signer: 'Sam Fictional, DO', status: 'active', effective_date: '2024-06-01', expiry_date: null, auto_renew: true, renewal_term_months: 12, notice_days: 30, has_cost: false, document_name: 'Attending_Fictional_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'No cost. Physician bills payers directly.' },
    ['f6', 'f7'], []);
  // 7. Transfer agreement, no cost.
  add({ ...base, id: 'c7', title: 'Patient transfer agreement', contract_type: 'transfer', category: 'Hospital transfer', vendor_id: 'v5', counterparty_signer: 'Hospital CEO (Sample)', status: 'active', effective_date: '2022-05-01', expiry_date: '2027-04-30', auto_renew: true, renewal_term_months: 36, notice_days: 120, has_cost: false, document_name: 'Transfer_MetroGeneral_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Reciprocal transfer agreement required for licensure. No cost.' },
    facilities.map((f) => f.id), []);
  // 8. Laundry, per lb, expired (to show alerts).
  add({ ...base, id: 'c8', title: 'Linen & laundry service agreement', contract_type: 'service', category: 'Laundry & linen', vendor_id: 'v6', counterparty_signer: 'Robin Demo, Owner', status: 'expired', effective_date: '2023-10-01', expiry_date: '2026-09-30', auto_renew: false, renewal_term_months: null, notice_days: 30, has_cost: true, document_name: 'CleanLinen_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Expired 9/30/2026; vendor still invoicing. Renewal draft pending.' },
    ['f1', 'f4'],
    [{ facility_id: null, description: 'Linen processing', rate: 0.89, unit: 'per lb', frequency: 'monthly', expected_quantity: 4000, monthly_cap: null, escalator_pct: 0, start_date: '2023-10-01' }]);
  // 9. Pest control, quarterly.
  add({ ...base, id: 'c9', title: 'Pest control service agreement', contract_type: 'service', category: 'Pest control', vendor_id: 'v7', counterparty_signer: 'Casey Test', status: 'active', effective_date: '2025-04-01', expiry_date: '2027-03-31', auto_renew: true, renewal_term_months: 12, notice_days: 30, has_cost: true, document_name: 'PestAway_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Monthly service per facility.' },
    facilities.map((f) => f.id),
    [{ facility_id: null, description: 'Monthly pest service', rate: 120, unit: 'per month', frequency: 'monthly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: '2025-04-01' }]);
  // 10-14. Ancillary, maintenance and another physician.
  const all = facilities.map((f) => f.id);
  add({ ...base, id: 'c10', title: 'Institutional pharmacy services agreement', contract_type: 'service', category: 'Pharmacy', vendor_id: 'v8', counterparty_signer: 'Morgan Example, President', status: 'active', effective_date: '2025-01-01', expiry_date: '2027-12-31', auto_renew: true, renewal_term_months: 12, notice_days: 90, has_cost: true, document_name: 'RxCare_Pharmacy_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Per patient day for house stock and consulting; drugs billed to payers.' },
    all, [{ facility_id: null, description: 'Consultant pharmacist & house stock', rate: 1.85, unit: 'per bed per month', frequency: 'monthly', expected_quantity: 120, monthly_cap: null, escalator_pct: 2, start_date: '2025-01-01' }]);
  add({ ...base, id: 'c11', title: 'Mobile x-ray and ultrasound services', contract_type: 'service', category: 'Mobile x-ray', vendor_id: 'v9', counterparty_signer: 'Drew Sample', status: 'active', effective_date: '2024-09-01', expiry_date: '2027-08-31', auto_renew: true, renewal_term_months: 12, notice_days: 60, has_cost: true, document_name: 'MobileView_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Per-visit pricing for Part A residents.' },
    ['f1', 'f2', 'f3', 'f5', 'f6', 'f7'], [
      { facility_id: null, description: 'Portable x-ray, per visit', rate: 95, unit: 'per visit', frequency: 'per occurrence', expected_quantity: 12, monthly_cap: null, escalator_pct: 0, start_date: '2024-09-01' },
      { facility_id: null, description: 'Portable ultrasound, per visit', rate: 160, unit: 'per visit', frequency: 'per occurrence', expected_quantity: 3, monthly_cap: null, escalator_pct: 0, start_date: '2024-09-01' },
    ]);
  add({ ...base, id: 'c12', title: 'Elevator maintenance agreement', contract_type: 'service', category: 'Elevator maintenance', vendor_id: 'v10', counterparty_signer: 'Quinn Demo', status: 'active', effective_date: '2022-01-01', expiry_date: '2027-06-30', auto_renew: true, renewal_term_months: 60, notice_days: 120, has_cost: true, document_name: 'LiftRight_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'Full maintenance, 5-year auto renewal. Watch the long notice window.' },
    ['f1', 'f2', 'f4', 'f5', 'f7', 'f8'], [{ facility_id: null, description: 'Full-service maintenance, per elevator', rate: 410, unit: 'per month', frequency: 'monthly', expected_quantity: 2, monthly_cap: null, escalator_pct: 4, start_date: '2022-01-01' }]);
  add({ ...base, id: 'c13', title: 'HVAC preventive maintenance agreement', contract_type: 'service', category: 'HVAC maintenance', vendor_id: 'v11', counterparty_signer: 'Riley Test', status: 'draft', effective_date: '2027-01-01', expiry_date: '2028-12-31', auto_renew: false, renewal_term_months: null, notice_days: 30, has_cost: true, document_name: null, legal_owner: 'Legal Demo User', summary: 'New agreement in draft. Quarterly PM visits.' },
    all, [{ facility_id: null, description: 'Quarterly preventive maintenance visit', rate: 1200, unit: 'per visit', frequency: 'quarterly', expected_quantity: 1, monthly_cap: null, escalator_pct: 0, start_date: '2027-01-01' }]);
  add({ ...base, id: 'c14', title: 'Consulting psychiatrist agreement', contract_type: 'physician', category: 'Psychiatry', vendor_id: 'v12', counterparty_signer: 'Jamie Sample, MD', status: 'active', effective_date: '2025-05-01', expiry_date: '2027-04-30', auto_renew: true, renewal_term_months: 12, notice_days: 60, has_cost: false, document_name: 'Psych_Sample_SAMPLE.pdf', legal_owner: 'Legal Demo User', summary: 'No cost to facility. Physician bills payers.' },
    ['f4', 'f7'], []);
  // Pinecrest IRF line-specific scope for medical director (line-level example)
  scopes.push({ id: `s${++sid}`, contract_id: 'c5', facility_id: 'f5', service_line_id: 'l5-3' });

  const notes: ContractNote[] = [
    { id: 'n1', contract_id: 'c5', author: 'Legal Demo User', body: 'Requested updated FMV opinion before renewal. Hourly rate looks high vs. benchmark.', created_at: '2026-11-20T15:00:00Z' },
    { id: 'n2', contract_id: 'c8', author: 'AP Demo User', body: 'Vendor still invoicing after expiry. Holding payment until legal confirms terms.', created_at: '2026-11-05T10:00:00Z' },
    { id: 'n3', contract_id: 'c4', author: 'Legal Demo User', body: 'Auto renews 1/1/2027. Decide by 11/2 notice date. Missed; renews for 12 months.', created_at: '2026-11-03T09:30:00Z' },
  ];
  const checks: InvoiceCheck[] = [
    { id: 'i1', vendor_id: 'v1', facility_id: 'f2', invoice_number: 'ACME-55821', invoice_date: '2026-11-30', lines: [{ price_term_id: 't1', description: 'Scheduled dumpster pickup (8 yd)', quantity: 4, billed_amount: 820, expected_amount: 785.07 }], billed_total: 820, expected_total: 785.07, variance: 34.93, result: 'mismatch', issues: ['Billed above contract rate for "Scheduled dumpster pickup (8 yd)"'], checked_by: 'AP Demo User', created_at: '2026-12-02T14:00:00Z' },
    { id: 'i2', vendor_id: 'v2', facility_id: 'f1', invoice_number: 'BIO-10442', invoice_date: '2026-11-30', lines: [{ price_term_id: 't4', description: 'Regulated medical waste', quantity: 950, billed_amount: 603.73, expected_amount: 603.73 }], billed_total: 603.73, expected_total: 603.73, variance: 0, result: 'match', issues: [], checked_by: 'AP Demo User', created_at: '2026-12-03T11:00:00Z' },
  ];

  return { organization: { id: 'org1', name: 'Sample Senior Care Holdings (DEMO)' }, facilities, lines, vendors, contracts, scopes, terms, notes, checks };
}
