import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Dataset, Role, Contract, ContractNote, InvoiceCheck, Facility, ServiceLine, Vendor, ContractScope, PriceTerm, Profile } from './types';
import { buildSeed } from './seed';
import { supabase, LIVE } from './lib/supabase';

/** Two modes behind one interface:
 *  - demo: fictional data kept in this browser (no backend), used when no database is configured
 *  - live: Supabase (Postgres + Auth + Storage) with row-level security by role */

const KEY = 'contracts-portal-demo-v3';
const USER_KEY = 'contracts-portal-user';

export interface AppUser { name: string; role: Role | null; email?: string; id?: string }
export const DEMO_USERS: AppUser[] = [
  { name: 'Admin Demo User', role: 'admin' },
  { name: 'AP Demo User', role: 'ap' },
  { name: 'Legal Demo User', role: 'legal' },
];

export const can = {
  editContracts: (r: Role | null) => r === 'admin' || r === 'legal',
  runChecks: (r: Role | null) => r === 'admin' || r === 'ap',
  admin: (r: Role | null) => r === 'admin',
};

export interface ContractDraft { contract: Contract; scopes: ContractScope[]; terms: PriceTerm[] }

export interface Store {
  live: boolean;
  ready: boolean;
  error: string | null;
  ds: Dataset;
  user: AppUser | null;
  signIn: (u: AppUser) => void; // demo only
  signOut: () => void;
  reload: () => Promise<void>;
  updateContract: (c: Contract) => Promise<void>;
  saveContract: (d: ContractDraft) => Promise<string>;
  deleteContract: (id: string) => Promise<void>;
  saveFacility: (f: Facility, lines: ServiceLine[]) => Promise<void>;
  saveVendor: (v: Vendor) => Promise<string>;
  addNote: (n: ContractNote) => Promise<void>;
  addCheck: (c: InvoiceCheck) => Promise<void>;
  uploadDocument: (contractId: string, file: File) => Promise<{ path: string; name: string }>;
  documentUrl: (path: string) => Promise<string | null>;
  listProfiles: () => Promise<Profile[]>;
  setRole: (id: string, role: Role | null) => Promise<void>;
  reset: () => void; // demo only
}

const Ctx = createContext<Store | null>(null);
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

const EMPTY: Dataset = { organization: { id: 'org', name: '' }, facilities: [], lines: [], vendors: [], contracts: [], scopes: [], terms: [], notes: [], checks: [] };

function loadDemo(): Dataset {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
  return buildSeed();
}

export function StoreProvider({ children }: { children: ReactNode }) {
  return LIVE ? <LiveProvider>{children}</LiveProvider> : <DemoProvider>{children}</DemoProvider>;
}

function DemoProvider({ children }: { children: ReactNode }) {
  const [ds, setDs] = useState<Dataset>(loadDemo);
  const [user, setUser] = useState<AppUser | null>(() => { try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); } catch { return null; } });
  const [docs] = useState(() => new Map<string, string>());
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(ds)); } catch { /* ignore */ } }, [ds]);
  const upsert = <T extends { id: string }>(arr: T[], x: T) => (arr.some((y) => y.id === x.id) ? arr.map((y) => (y.id === x.id ? x : y)) : [...arr, x]);

  const store: Store = {
    live: false, ready: true, error: null, ds, user,
    signIn: (u) => { setUser(u); try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } },
    signOut: () => { setUser(null); try { sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ } },
    reload: async () => {},
    updateContract: async (c) => setDs((d) => ({ ...d, contracts: upsert(d.contracts, c) })),
    saveContract: async ({ contract, scopes, terms }) => {
      setDs((d) => ({ ...d, contracts: upsert(d.contracts, contract), scopes: [...d.scopes.filter((s) => s.contract_id !== contract.id), ...scopes], terms: [...d.terms.filter((t) => t.contract_id !== contract.id), ...terms] }));
      return contract.id;
    },
    deleteContract: async (id) => setDs((d) => ({ ...d, contracts: d.contracts.filter((c) => c.id !== id), scopes: d.scopes.filter((s) => s.contract_id !== id), terms: d.terms.filter((t) => t.contract_id !== id) })),
    saveFacility: async (f, lines) => setDs((d) => ({ ...d, facilities: upsert(d.facilities, f), lines: [...d.lines.filter((l) => l.facility_id !== f.id), ...lines] })),
    saveVendor: async (v) => { setDs((d) => ({ ...d, vendors: upsert(d.vendors, v) })); return v.id; },
    addNote: async (n) => setDs((d) => ({ ...d, notes: [...d.notes, n] })),
    addCheck: async (c) => setDs((d) => ({ ...d, checks: [c, ...d.checks] })),
    uploadDocument: async (contractId, file) => { const path = `${contractId}/${file.name}`; docs.set(path, URL.createObjectURL(file)); return { path, name: file.name }; },
    documentUrl: async (path) => docs.get(path) ?? null,
    listProfiles: async () => DEMO_USERS.map((u, i) => ({ id: String(i), email: `${u.role}@demo.example`, full_name: u.name, role: u.role! })),
    setRole: async () => {},
    reset: () => setDs(buildSeed()),
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

const num = (v: unknown) => (v == null ? null : Number(v));

function LiveProvider({ children }: { children: ReactNode }) {
  const sb = supabase!;
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [ds, setDs] = useState<Dataset>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setReady(true); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const reload = useCallback(async () => {
    if (!session) return;
    const all = async <T,>(table: string, order = 'id'): Promise<T[]> => {
      const out: T[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error: e } = await sb.from(table).select('*').order(order).range(from, from + 999);
        if (e) throw new Error(`${table}: ${e.message}`);
        out.push(...(data as T[]));
        if (!data || data.length < 1000) break;
      }
      return out;
    };
    try {
      const { data: prof } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      const u: AppUser = { id: session.user.id, email: session.user.email, name: prof?.full_name || session.user.email || 'User', role: prof?.role ?? null };
      setUser(u);
      if (!u.role) { setReady(true); return; }
      const [facilities, lines, vendors, contracts, scopes, terms, notes, checks, org] = await Promise.all([
        all<Facility>('facilities', 'name'), all<ServiceLine>('service_lines'), all<Vendor>('vendors', 'name'), all<Contract>('contracts'),
        all<ContractScope>('contract_scopes'), all<PriceTerm>('price_terms'), all<ContractNote>('contract_notes', 'created_at'), all<InvoiceCheck>('invoice_checks', 'created_at'),
        sb.from('settings').select('value').eq('key', 'organization_name').maybeSingle(),
      ]);
      setDs({
        organization: { id: 'org', name: (org.data?.value as string) || 'Your organization' },
        facilities: facilities.map((f) => ({ ...f, code: f.code ?? '', city: f.city ?? '', state: f.state ?? '', region: f.region ?? '' })), lines, vendors: vendors.map((v) => ({ ...v, aliases: v.aliases ?? [] })),
        contracts: contracts.map((c) => ({ ...c, attributes: c.attributes ?? {} })),
        scopes,
        terms: terms.map((t) => ({ ...t, rate: Number(t.rate), expected_quantity: Number(t.expected_quantity), monthly_cap: num(t.monthly_cap), escalator_pct: Number(t.escalator_pct) })),
        notes,
        checks: checks.reverse().map((c) => ({ ...c, billed_total: Number(c.billed_total), expected_total: Number(c.expected_total), variance: Number(c.variance) })),
      });
      setError(null);
    } catch (e) { setError((e as Error).message); }
    setReady(true);
  }, [session, sb]);

  useEffect(() => { if (session) { setReady(false); reload(); } else { setUser(null); setDs(EMPTY); } }, [session, reload]);

  const must = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };
  const contractRow = (c: Contract) => {
    const { id, title, contract_type, category, vendor_id, counterparty_signer, status, effective_date, expiry_date, auto_renew, renewal_term_months, notice_days, has_cost, document_name, document_path, legal_owner, summary, attributes, is_master, decision, decision_owner } = c;
    return { id, title, contract_type, category, vendor_id, counterparty_signer, status, effective_date, expiry_date, auto_renew, renewal_term_months, notice_days, has_cost, document_name, document_path, legal_owner, summary, attributes, is_master, decision, decision_owner, updated_at: new Date().toISOString() };
  };
  const replace = <T extends { id: string }>(arr: T[], x: T) => (arr.some((y) => y.id === x.id) ? arr.map((y) => (y.id === x.id ? x : y)) : [...arr, x]);

  const store: Store = {
    live: true, ready, error, ds, user,
    signIn: () => {},
    signOut: () => { sb.auth.signOut(); },
    reload,
    updateContract: async (c) => {
      must(await sb.from('contracts').update(contractRow(c)).eq('id', c.id));
      setDs((d) => ({ ...d, contracts: replace(d.contracts, c) }));
    },
    saveContract: async ({ contract, scopes, terms }) => {
      must(await sb.from('contracts').upsert(contractRow(contract)));
      must(await sb.from('contract_scopes').delete().eq('contract_id', contract.id));
      if (scopes.length) must(await sb.from('contract_scopes').insert(scopes));
      must(await sb.from('price_terms').delete().eq('contract_id', contract.id));
      if (terms.length) must(await sb.from('price_terms').insert(terms));
      setDs((d) => ({ ...d, contracts: replace(d.contracts, contract), scopes: [...d.scopes.filter((s) => s.contract_id !== contract.id), ...scopes], terms: [...d.terms.filter((t) => t.contract_id !== contract.id), ...terms] }));
      return contract.id;
    },
    deleteContract: async (id) => {
      must(await sb.from('contracts').delete().eq('id', id));
      setDs((d) => ({ ...d, contracts: d.contracts.filter((c) => c.id !== id), scopes: d.scopes.filter((s) => s.contract_id !== id), terms: d.terms.filter((t) => t.contract_id !== id) }));
    },
    saveFacility: async (f, lines) => {
      must(await sb.from('facilities').upsert({ ...f, code: f.code?.trim() || null }));
      must(await sb.from('service_lines').delete().eq('facility_id', f.id));
      if (lines.length) must(await sb.from('service_lines').insert(lines));
      setDs((d) => ({ ...d, facilities: replace(d.facilities, f).sort((a, b) => a.name.localeCompare(b.name)), lines: [...d.lines.filter((l) => l.facility_id !== f.id), ...lines] }));
    },
    saveVendor: async (v) => {
      must(await sb.from('vendors').upsert(v));
      setDs((d) => ({ ...d, vendors: replace(d.vendors, v) }));
      return v.id;
    },
    addNote: async (n) => { must(await sb.from('contract_notes').insert(n)); setDs((d) => ({ ...d, notes: [...d.notes, n] })); },
    addCheck: async (c) => { must(await sb.from('invoice_checks').insert(c)); setDs((d) => ({ ...d, checks: [c, ...d.checks] })); },
    uploadDocument: async (contractId, file) => {
      const path = `${contractId}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
      must(await sb.storage.from('contracts').upload(path, file, { upsert: false }));
      return { path, name: file.name };
    },
    documentUrl: async (path) => { const { data } = await sb.storage.from('contracts').createSignedUrl(path, 300); return data?.signedUrl ?? null; },
    listProfiles: async () => must(await sb.from('profiles').select('*').order('email')) as Profile[],
    setRole: async (id, role) => { must(await sb.from('profiles').update({ role }).eq('id', id)); },
    reset: () => {},
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
