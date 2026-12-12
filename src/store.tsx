import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Dataset, Role, Contract, ContractNote, InvoiceCheck } from './types';
import { buildSeed } from './seed';

const KEY = 'contracts-portal-demo-v3';
const USER_KEY = 'contracts-portal-user';

export interface DemoUser { name: string; role: Role }
export const DEMO_USERS: DemoUser[] = [
  { name: 'Admin Demo User', role: 'admin' },
  { name: 'AP Demo User', role: 'ap' },
  { name: 'Legal Demo User', role: 'legal' },
];

export const can = {
  editContracts: (r: Role) => r === 'admin' || r === 'legal',
  runChecks: (r: Role) => r === 'admin' || r === 'ap',
  addNotes: (_r: Role) => true,
};

interface Store {
  ds: Dataset;
  user: DemoUser | null;
  signIn: (u: DemoUser) => void;
  signOut: () => void;
  updateContract: (c: Contract) => void;
  addNote: (n: ContractNote) => void;
  addCheck: (c: InvoiceCheck) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

function load(): Dataset {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return buildSeed();
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ds, setDs] = useState<Dataset>(load);
  const [user, setUser] = useState<DemoUser | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(ds)); } catch { /* ignore */ } }, [ds]);

  const store: Store = {
    ds,
    user,
    signIn: (u) => { setUser(u); try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } },
    signOut: () => { setUser(null); try { sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ } },
    updateContract: (c) => setDs((d) => ({ ...d, contracts: d.contracts.map((x) => (x.id === c.id ? c : x)) })),
    addNote: (n) => setDs((d) => ({ ...d, notes: [...d.notes, n] })),
    addCheck: (c) => setDs((d) => ({ ...d, checks: [c, ...d.checks] })),
    reset: () => setDs(buildSeed()),
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
