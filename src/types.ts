export type Role = 'admin' | 'ap' | 'legal';

export const LINE_TYPES = ['SNF', 'ALF', 'IRF', 'Memory Care', 'LTACH', 'Hospice', 'Home Health'] as const;
export type LineType = (typeof LINE_TYPES)[number];

export const CONTRACT_TYPES = ['service', 'physician', 'transfer', 'other'] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];
export const CONTRACT_TYPE_LABEL: Record<ContractType, string> = {
  service: 'Service agreement (SLA)',
  physician: 'Physician agreement',
  transfer: 'Transfer agreement',
  other: 'Other',
};

export const CONTRACT_STATUSES = ['draft', 'under_review', 'active', 'expired', 'terminated'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];
export const STATUS_LABEL: Record<ContractStatus, string> = {
  draft: 'Draft',
  under_review: 'Under legal review',
  active: 'Active',
  expired: 'Expired',
  terminated: 'Terminated',
};

export const UNITS = ['per pickup', 'per month', 'per lb', 'per container', 'per hour', 'per visit', 'per year', 'per bed per month', 'flat fee'] as const;
export type Unit = (typeof UNITS)[number];

export const FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'annual', 'per occurrence'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface Organization { id: string; name: string }

export interface Facility {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  region: string;
}

export interface ServiceLine {
  id: string;
  facility_id: string;
  line_type: LineType;
  beds: number;
}

export interface Vendor {
  id: string;
  name: string;
  category: string;
  contact_name: string;
  contact_email: string;
  phone: string;
}

export interface Contract {
  id: string;
  title: string;
  contract_type: ContractType;
  category: string; // e.g. Trash, Medical waste, Medical director
  vendor_id: string;
  counterparty_signer: string; // who signed for the other side
  status: ContractStatus;
  effective_date: string; // ISO yyyy-mm-dd
  expiry_date: string | null; // null = evergreen
  auto_renew: boolean;
  renewal_term_months: number | null;
  notice_days: number | null; // notice needed to cancel/renegotiate
  has_cost: boolean;
  document_name: string | null;
  document_path: string | null;
  legal_owner: string | null;
  summary: string;
}

/** Which facility (and optionally which line on that property) a contract covers. */
export interface ContractScope {
  id: string;
  contract_id: string;
  facility_id: string;
  service_line_id: string | null; // null = whole facility
}

export interface PriceTerm {
  id: string;
  contract_id: string;
  facility_id: string | null; // null = applies to every covered facility
  description: string;
  rate: number;
  unit: Unit;
  frequency: Frequency;
  expected_quantity: number; // typical quantity per billing month, for budgeting
  monthly_cap: number | null; // max billable per month
  escalator_pct: number; // annual increase on each anniversary of start_date
  start_date: string;
}

export interface ContractNote {
  id: string;
  contract_id: string;
  author: string;
  body: string;
  created_at: string;
}

export interface InvoiceLine {
  price_term_id: string | null;
  description: string;
  quantity: number;
  billed_amount: number;
  expected_amount: number | null;
}

export type CheckResult = 'match' | 'mismatch' | 'no_contract';

export interface InvoiceCheck {
  id: string;
  vendor_id: string;
  facility_id: string;
  invoice_number: string;
  invoice_date: string;
  lines: InvoiceLine[];
  billed_total: number;
  expected_total: number;
  variance: number;
  result: CheckResult;
  issues: string[];
  checked_by: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: Role;
}

export interface Dataset {
  organization: Organization;
  facilities: Facility[];
  lines: ServiceLine[];
  vendors: Vendor[];
  contracts: Contract[];
  scopes: ContractScope[];
  terms: PriceTerm[];
  notes: ContractNote[];
  checks: InvoiceCheck[];
}

/** High-level service groups shown per facility. */
export const SERVICE_GROUPS = ['Physicians', 'Ancillary services', 'Maintenance', 'Environmental & waste', 'Transfer agreements', 'Other'] as const;
export type ServiceGroup = (typeof SERVICE_GROUPS)[number];
const GROUP_OF: Record<string, ServiceGroup> = {
  'Medical director': 'Physicians', 'Attending physician': 'Physicians', Psychiatry: 'Physicians',
  Pharmacy: 'Ancillary services', 'Mobile x-ray': 'Ancillary services', 'Laundry & linen': 'Ancillary services', Lab: 'Ancillary services',
  'Elevator maintenance': 'Maintenance', 'HVAC maintenance': 'Maintenance',
  Trash: 'Environmental & waste', 'Medical waste': 'Environmental & waste', 'Pest control': 'Environmental & waste',
  'Hospital transfer': 'Transfer agreements',
};
export function groupOf(c: { category: string; contract_type: ContractType }): ServiceGroup {
  return GROUP_OF[c.category] ?? (c.contract_type === 'physician' ? 'Physicians' : c.contract_type === 'transfer' ? 'Transfer agreements' : 'Other');
}
