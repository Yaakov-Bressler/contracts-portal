import type { ContractType, Unit, Frequency } from './types';

/** Contract groups and types, mirroring how the operator files contracts today. */
export const TAXONOMY: { group: string; types: string[] }[] = [
  { group: 'Clinical Agreements', types: ['Agency Staff', 'Audiology', 'Dental', 'Dialysis', 'Dysphagia', 'Hospice', 'Labs', 'Optometry', 'Pharmacy', 'Pharmacy Consultant', 'Podiatry', 'Radiology', 'Respiratory/Oxygen', 'Therapy', 'Transportation', 'Vascular Access'] },
  { group: 'Physicians', types: ['Medical Director', 'Subacute Medical Director', 'Cardiology Consultant', 'Infection Prevention', 'Nephrology Director', 'Nurse Practitioner', 'Physiatry', 'Psychiatry', 'Pulmonary Consultant'] },
  { group: 'Dietary', types: ['Dietary Consultant', 'Dietary Services', 'Dish Machine'] },
  { group: 'Maintenance', types: ['Elevators', 'Elevator Inspection', 'Fire Safety', 'Generators', 'HVAC', 'Landscaping', 'Medical Equipment Repair', 'Medical Waste', 'Pest Control', 'Shredding', 'Snow Removal', 'Trash', 'Water Treatment'] },
  { group: 'Leased Equipment', types: ['Leased Copiers', 'Medical Equipment Lease', 'Therapy Equipment'] },
  { group: 'Software', types: ['EMR Clinical Software', 'Billing Software', 'Payroll', 'Staffing Software', 'Referral Software', 'Therapy Software'] },
  { group: 'Utilities', types: ['Utility Supply Agreements', 'Telecommunication', 'Cable TV'] },
  { group: 'Transfer & Affiliation', types: ['Transfer Agreements', 'Evacuation Transfer Agreement', 'ACO/Hospital Affiliation', 'School Affiliation'] },
  { group: 'Other', types: ['Housekeeping and Laundry', 'Beautician/Salon', 'Behavioral Health/Psychological Services', 'Wound Consults', 'Legal Engagement', 'Consultant', 'Easement/Property Lease Agreements'] },
];

export const groupOfType = (type: string) => TAXONOMY.find((g) => g.types.includes(type))?.group ?? 'Other';

/** Types every facility is expected to have; a missing one is flagged as a coverage gap. */
export const REQUIRED_TYPES = ['Medical Director', 'Pharmacy', 'Transfer Agreements', 'Trash', 'Medical Waste', 'Pest Control', 'Elevators', 'Fire Safety'];

/** Type-specific fields captured on each contract (like the custom fields per layout today). */
export const TYPE_FIELDS: Record<string, string[]> = {
  Trash: ['Bin size', 'Pickups per week', 'Recycling', 'Compactor'],
  'Medical Waste': ['Container types', 'Pickup schedule'],
  'Medical Director': ['Hours per month', 'Insurance on file', 'Time logs required'],
  'Subacute Medical Director': ['Hours per month', 'Insurance on file'],
  Psychiatry: ['Visits per month', 'Billing'],
  Elevators: ['Number of elevators', 'Coverage'],
  Pharmacy: ['Delivery schedule', 'Emergency kit'],
  Therapy: ['Disciplines', 'Billing model'],
  'Utility Supply Agreements': ['Commodity', 'Account count'],
  'Pest Control': ['Visits', 'Includes bed bugs'],
  'Transfer Agreements': ['Hospital', 'Reciprocal'],
};

export interface TypeTemplate {
  ctype: ContractType;
  priced: { description: string; rate: [number, number]; unit: Unit; frequency: Frequency; qty: number; cap?: number; esc?: number }[];
  attrs?: () => Record<string, string>;
  termYears: [number, number];
  notice: number;
}

/** How sample contracts of each type are priced. All fictional. */
export const TEMPLATES: Record<string, TypeTemplate> = {
  Trash: { ctype: 'service', termYears: [3, 3], notice: 30, priced: [{ description: 'Scheduled pickup (8 yd)', rate: [140, 190], unit: 'per pickup', frequency: 'weekly', qty: 20, esc: 5 }, { description: 'Extra pickup', rate: [85, 110], unit: 'per pickup', frequency: 'per occurrence', qty: 1, esc: 5 }], attrs: () => ({ 'Bin size': '8 yd', 'Pickups per week': '5', Recycling: 'Yes, 4 yd weekly', Compactor: 'No' }) },
  'Medical Waste': { ctype: 'service', termYears: [3, 5], notice: 60, priced: [{ description: 'Regulated medical waste', rate: [0.55, 0.7], unit: 'per lb', frequency: 'monthly', qty: 900, cap: 750, esc: 2.5 }, { description: 'Sharps container exchange', rate: [12, 16], unit: 'per container', frequency: 'monthly', qty: 20, esc: 2.5 }], attrs: () => ({ 'Container types': 'Red bag, sharps', 'Pickup schedule': 'Biweekly' }) },
  'Pest Control': { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Monthly service', rate: [95, 160], unit: 'per month', frequency: 'monthly', qty: 1 }], attrs: () => ({ Visits: 'Monthly', 'Includes bed bugs': 'No' }) },
  Elevators: { ctype: 'service', termYears: [5, 5], notice: 120, priced: [{ description: 'Full maintenance, per elevator', rate: [380, 460], unit: 'per month', frequency: 'monthly', qty: 2, esc: 4 }], attrs: () => ({ 'Number of elevators': '2', Coverage: 'Full parts and labor' }) },
  'Elevator Inspection': { ctype: 'service', termYears: [1, 1], notice: 30, priced: [{ description: 'Annual inspection', rate: [450, 650], unit: 'per visit', frequency: 'annual', qty: 1 }] },
  'Fire Safety': { ctype: 'service', termYears: [1, 3], notice: 30, priced: [{ description: 'Quarterly sprinkler and alarm inspection', rate: [600, 900], unit: 'per visit', frequency: 'quarterly', qty: 1, esc: 3 }] },
  HVAC: { ctype: 'service', termYears: [1, 3], notice: 30, priced: [{ description: 'Preventive maintenance visit', rate: [900, 1400], unit: 'per visit', frequency: 'quarterly', qty: 1 }] },
  Landscaping: { ctype: 'service', termYears: [1, 1], notice: 30, priced: [{ description: 'Seasonal grounds maintenance', rate: [700, 1200], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  'Snow Removal': { ctype: 'service', termYears: [1, 1], notice: 30, priced: [{ description: 'Plow and salt, per event', rate: [350, 600], unit: 'per visit', frequency: 'per occurrence', qty: 2 }] },
  Generators: { ctype: 'service', termYears: [1, 3], notice: 30, priced: [{ description: 'Generator PM and load test', rate: [500, 800], unit: 'per visit', frequency: 'quarterly', qty: 1 }] },
  'Water Treatment': { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Legionella testing and treatment', rate: [250, 400], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  Shredding: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Shred bin service', rate: [45, 75], unit: 'per month', frequency: 'monthly', qty: 3 }] },
  'Medical Director': { ctype: 'physician', termYears: [1, 2], notice: 60, priced: [{ description: 'Medical director stipend', rate: [1500, 4000], unit: 'per month', frequency: 'monthly', qty: 1 }], attrs: () => ({ 'Hours per month': '10 to 12', 'Insurance on file': 'Yes', 'Time logs required': 'Monthly' }) },
  'Subacute Medical Director': { ctype: 'physician', termYears: [1, 2], notice: 60, priced: [{ description: 'Subacute director stipend', rate: [1000, 2500], unit: 'per month', frequency: 'monthly', qty: 1 }], attrs: () => ({ 'Hours per month': '8', 'Insurance on file': 'Yes' }) },
  Psychiatry: { ctype: 'physician', termYears: [1, 2], notice: 30, priced: [], attrs: () => ({ 'Visits per month': '4', Billing: 'Bills payers directly, no cost to facility' }) },
  'Infection Prevention': { ctype: 'physician', termYears: [1, 1], notice: 30, priced: [{ description: 'Infection prevention consulting', rate: [500, 900], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  Physiatry: { ctype: 'physician', termYears: [1, 2], notice: 30, priced: [] },
  'Nurse Practitioner': { ctype: 'physician', termYears: [1, 2], notice: 30, priced: [] },
  Pharmacy: { ctype: 'service', termYears: [3, 3], notice: 90, priced: [{ description: 'House stock and consulting', rate: [1.6, 2.1], unit: 'per bed per month', frequency: 'monthly', qty: 120, esc: 2 }], attrs: () => ({ 'Delivery schedule': '2x daily', 'Emergency kit': 'Included' }) },
  'Pharmacy Consultant': { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Monthly drug regimen review', rate: [800, 1200], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  Therapy: { ctype: 'service', termYears: [2, 3], notice: 90, priced: [{ description: 'Part B therapy, per treatment', rate: [38, 52], unit: 'per treatment', frequency: 'per occurrence', qty: 600, esc: 2 }], attrs: () => ({ Disciplines: 'PT, OT, SLP', 'Billing model': 'Per treatment' }) },
  Labs: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Stat draw fee', rate: [25, 40], unit: 'per visit', frequency: 'per occurrence', qty: 15 }] },
  Radiology: { ctype: 'service', termYears: [1, 3], notice: 60, priced: [{ description: 'Portable x-ray', rate: [85, 110], unit: 'per visit', frequency: 'per occurrence', qty: 12 }] },
  'Respiratory/Oxygen': { ctype: 'service', termYears: [2, 3], notice: 60, priced: [{ description: 'Oxygen concentrator rental', rate: [28, 40], unit: 'per month', frequency: 'monthly', qty: 25 }] },
  Transportation: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Wheelchair van, one way', rate: [65, 95], unit: 'per trip', frequency: 'per occurrence', qty: 30 }] },
  Dental: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] },
  Podiatry: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] },
  Audiology: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] },
  Hospice: { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] },
  Dialysis: { ctype: 'service', termYears: [2, 3], notice: 60, priced: [] },
  'Dietary Consultant': { ctype: 'service', termYears: [1, 2], notice: 30, priced: [{ description: 'Registered dietitian hours', rate: [55, 75], unit: 'per hour', frequency: 'monthly', qty: 24 }] },
  'Dish Machine': { ctype: 'service', termYears: [3, 3], notice: 30, priced: [{ description: 'Dish machine lease and chemicals', rate: [350, 500], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  'Leased Copiers': { ctype: 'service', termYears: [3, 5], notice: 90, priced: [{ description: 'Copier lease', rate: [180, 260], unit: 'per month', frequency: 'monthly', qty: 2 }] },
  'EMR Clinical Software': { ctype: 'service', termYears: [3, 3], notice: 90, priced: [{ description: 'EMR license', rate: [9, 13], unit: 'per bed per month', frequency: 'monthly', qty: 120, esc: 3 }] },
  Payroll: { ctype: 'service', termYears: [3, 3], notice: 90, priced: [{ description: 'Payroll processing', rate: [900, 1300], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  'Utility Supply Agreements': { ctype: 'service', termYears: [2, 3], notice: 60, priced: [{ description: 'Electricity supply', rate: [0.089, 0.112], unit: 'per kWh', frequency: 'monthly', qty: 60000 }], attrs: () => ({ Commodity: 'Electricity', 'Account count': '2' }) },
  Telecommunication: { ctype: 'service', termYears: [3, 3], notice: 60, priced: [{ description: 'Internet and voice bundle', rate: [650, 950], unit: 'per month', frequency: 'monthly', qty: 1 }] },
  'Cable TV': { ctype: 'service', termYears: [3, 5], notice: 60, priced: [{ description: 'Bulk cable, per room', rate: [9, 14], unit: 'per month', frequency: 'monthly', qty: 70 }] },
  'Transfer Agreements': { ctype: 'transfer', termYears: [3, 5], notice: 90, priced: [], attrs: () => ({ Hospital: 'Regional sample hospital', Reciprocal: 'Yes' }) },
  'Evacuation Transfer Agreement': { ctype: 'transfer', termYears: [3, 5], notice: 90, priced: [] },
  'ACO/Hospital Affiliation': { ctype: 'other', termYears: [1, 3], notice: 60, priced: [] },
  'Housekeeping and Laundry': { ctype: 'service', termYears: [1, 3], notice: 60, priced: [{ description: 'Housekeeping and laundry management', rate: [18000, 24000], unit: 'per month', frequency: 'monthly', qty: 1, esc: 3 }] },
  'Beautician/Salon': { ctype: 'service', termYears: [1, 2], notice: 30, priced: [] },
  'Wound Consults': { ctype: 'physician', termYears: [1, 2], notice: 30, priced: [{ description: 'Wound consult visit', rate: [125, 175], unit: 'per visit', frequency: 'per occurrence', qty: 8 }] },
};
