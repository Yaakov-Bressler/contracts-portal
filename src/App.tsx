import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useStore, DEMO_USERS } from './store';
import Dashboard from './pages/Dashboard';
import InvoiceCheckPage from './pages/InvoiceCheck';
import Checks from './pages/Checks';
import Contracts from './pages/Contracts';
import ContractList from './pages/ContractList';
import ContractDetail from './pages/ContractDetail';
import Renewals from './pages/Renewals';
import Facilities, { FacilityDetail } from './pages/Facilities';
import Vendors, { VendorDetail } from './pages/Vendors';
import Import from './pages/Import';

const ROLE_LABEL = { admin: 'Admin', ap: 'Accounts payable', legal: 'Legal' };

function Login() {
  const { signIn } = useStore();
  return (
    <div className="login">
      <div className="card login-card">
        <h1>Contracts Portal</h1>
        <p className="muted">Demo version with fictional sample data. Choose a role to sign in.</p>
        {DEMO_USERS.map((u) => (
          <button key={u.role} className="btn block" onClick={() => signIn(u)}>
            Sign in as {ROLE_LABEL[u.role]}
          </button>
        ))}
        <p className="small muted">In the real version each person signs in with their own email and password, and their role controls what they can see and change.</p>
      </div>
    </div>
  );
}

export default function App() {
  const { user, signOut, ds, reset } = useStore();
  if (!user) return <Login />;
  const isAp = user.role === 'ap' || user.role === 'admin';
  return (
    <HashRouter>
      <div className="shell">
        <aside className="side">
          <div className="brand">Contracts Portal</div>
          <div className="org">{ds.organization.name}</div>
          <nav>
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/contracts">Facilities & contracts</NavLink>
            {isAp && <NavLink to="/check">Check an invoice</NavLink>}
            <NavLink to="/checks">Invoice check log</NavLink>
            <NavLink to="/renewals">Renewals & decisions</NavLink>
            <NavLink to="/vendors">Vendors & spend</NavLink>
            {user.role === 'admin' && <NavLink to="/import">Import from current system</NavLink>}
          </nav>
          <div className="who">
            <div>{user.name}</div>
            <div className="badge">{ROLE_LABEL[user.role]}</div>
            <button className="link" onClick={signOut}>Sign out</button>
            {user.role === 'admin' && <button className="link" onClick={reset}>Reset sample data</button>}
          </div>
        </aside>
        <main>
          <div className="banner">Sample data only. Every name, vendor and price here is fictional.</div>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/check" element={isAp ? <InvoiceCheckPage /> : <Navigate to="/" />} />
            <Route path="/checks" element={<Checks />} />
            <Route path="/contracts" element={<Contracts />} />
            <Route path="/contracts/all" element={<ContractList />} />
            <Route path="/contracts/:id" element={<ContractDetail />} />
            <Route path="/renewals" element={<Renewals />} />
            <Route path="/facilities" element={<Facilities />} />
            <Route path="/facilities/:id" element={<FacilityDetail />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/vendors/:id" element={<VendorDetail />} />
            <Route path="/import" element={<Import />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
