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

export const UNITS = ['per pickup', 'per month', 'per lb', 'per container', 'per hour', 'per visit', 'per year', 'per bed per month', 'per resident day', 'per treatment', 'per trip', 'per kWh', 'per therm', 'per test', 'flat fee'] as const;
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
  entity_type: EntityType;
}

export const ENTITY_TYPES = ['Facility', 'Dialysis', 'Home Care', 'Hospice', 'Corporate'] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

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
  aliases: string[]; // other spellings found in old records, merged into this vendor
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
  attributes: Record<string, string>; // type-specific fields, e.g. bin size, hours
  is_master: boolean; // one agreement covering many facilities
  decision: Decision | null; // legal's call on the next renewal
  decision_owner: string | null;
}

export const DECISIONS = ['renew', 'renegotiate', 'terminate'] as const;
export type Decision = (typeof DECISIONS)[number];
export const DECISION_LABEL: Record<Decision, string> = { renew: 'Renew as is', renegotiate: 'Renegotiate', terminate: 'Terminate' };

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
  role: Role | null;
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
