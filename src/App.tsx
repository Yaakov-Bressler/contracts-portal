import { useState } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useStore, can } from './store';
import Dashboard from './pages/Dashboard';
import InvoiceCheckPage from './pages/InvoiceCheck';
import Checks from './pages/Checks';
import Contracts from './pages/Contracts';
import ContractList from './pages/ContractList';
import ContractDetail from './pages/ContractDetail';
import ContractForm from './pages/ContractForm';
import Renewals from './pages/Renewals';
import Facilities, { FacilityDetail } from './pages/Facilities';
import Vendors, { VendorDetail } from './pages/Vendors';
import Import from './pages/Import';
import { AdminFacilities, AdminUsers, DataImport } from './pages/Admin';
import { DemoLogin, LiveLogin, Pending, SetNewPassword, ROLE_LABEL } from './pages/Login';

export default function App() {
  const { user, signOut, ds, reset, live, ready, error, reload } = useStore();
  const [resetting, setResetting] = useState(() => new URLSearchParams(location.search).has('reset'));

  if (!ready) return <div className="login"><p className="muted">Loading…</p></div>;
  if (!user) return live ? <LiveLogin /> : <DemoLogin />;
  if (live && resetting) return <SetNewPassword onDone={() => { history.replaceState(null, '', location.pathname + location.hash); setResetting(false); }} />;
  if (!user.role) return <Pending />;

  const isAp = can.runChecks(user.role);
  const isAdmin = can.admin(user.role);
  const canEdit = can.editContracts(user.role);
  return (
    <HashRouter>
      <div className="shell">
        <aside className="side">
          <div className="brand">Contracts Portal</div>
          <div className="org">{ds.organization.name}</div>
          <nav>
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/contracts" end>Facilities & contracts</NavLink>
            {canEdit && <NavLink to="/contracts/new">Add a contract</NavLink>}
            {isAp && <NavLink to="/check">Check an invoice</NavLink>}
            <NavLink to="/checks">Invoice check log</NavLink>
            <NavLink to="/renewals">Renewals & decisions</NavLink>
            <NavLink to="/vendors">Vendors & spend</NavLink>
            {isAdmin && <div className="nav-h">Admin</div>}
            {isAdmin && <NavLink to="/admin/facilities">Facilities setup</NavLink>}
            {isAdmin && <NavLink to="/admin/import">Import from spreadsheet</NavLink>}
            {isAdmin && <NavLink to="/admin/users">Users and access</NavLink>}
            {isAdmin && !live && <NavLink to="/import">Import from current system</NavLink>}
          </nav>
          <div className="who">
            <div>{user.name}</div>
            <div className="badge">{ROLE_LABEL[user.role]}</div>
            <button className="link" onClick={signOut}>Sign out</button>
            {!live && isAdmin && <button className="link" onClick={reset}>Reset sample data</button>}
          </div>
        </aside>
        <main>
          {!live && <div className="banner">Sample data only. Every name, vendor and price here is fictional.</div>}
          {error && <div className="banner bad">Could not load data: {error} <button className="link" onClick={() => reload()}>Try again</button></div>}
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/check" element={isAp ? <InvoiceCheckPage /> : <Navigate to="/" />} />
            <Route path="/checks" element={<Checks />} />
            <Route path="/contracts" element={<Contracts />} />
            <Route path="/contracts/all" element={<ContractList />} />
            <Route path="/contracts/new" element={<ContractForm key="new" />} />
            <Route path="/contracts/:id/edit" element={<ContractForm />} />
            <Route path="/contracts/:id" element={<ContractDetail />} />
            <Route path="/renewals" element={<Renewals />} />
            <Route path="/facilities" element={<Facilities />} />
            <Route path="/facilities/:id" element={<FacilityDetail />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/vendors/:id" element={<VendorDetail />} />
            <Route path="/import" element={isAdmin ? <Import /> : <Navigate to="/" />} />
            <Route path="/admin/facilities" element={isAdmin ? <AdminFacilities /> : <Navigate to="/" />} />
            <Route path="/admin/import" element={isAdmin ? <DataImport /> : <Navigate to="/" />} />
            <Route path="/admin/users" element={isAdmin ? <AdminUsers /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
