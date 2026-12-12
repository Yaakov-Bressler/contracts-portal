import { useState } from 'react';
import { useStore, DEMO_USERS } from '../store';
import { supabase, SITE_URL } from '../lib/supabase';

export const ROLE_LABEL = { admin: 'Admin', ap: 'Accounts payable', legal: 'Legal' } as const;

export function DemoLogin() {
  const { signIn } = useStore();
  return (
    <div className="login">
      <div className="card login-card">
        <h1>Contracts Portal</h1>
        <p className="muted">Demo version with fictional sample data. Choose a role to sign in.</p>
        {DEMO_USERS.map((u) => (
          <button key={u.role} className="btn block" onClick={() => signIn(u)}>Sign in as {ROLE_LABEL[u.role!]}</button>
        ))}
        <p className="small muted">In the real version each person signs in with their own email and password, and their role controls what they can see and change.</p>
      </div>
    </div>
  );
}

type Mode = 'in' | 'up' | 'reset';

export function LiveLogin() {
  const sb = supabase!;
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null); setBusy(true);
    try {
      if (mode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'up') {
        if (password.length < 8) throw new Error('Use at least 8 characters for the password.');
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: SITE_URL } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Check your email for a confirmation link. After that, an admin gives you access.' });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: SITE_URL + '?reset=1' });
        if (error) throw error;
        setMsg({ ok: true, text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (x) { setMsg({ ok: false, text: (x as Error).message }); }
    setBusy(false);
  };

  return (
    <div className="login">
      <form className="card login-card" onSubmit={submit}>
        <h1>Contracts Portal</h1>
        <p className="muted">{mode === 'in' ? 'Sign in with your work email.' : mode === 'up' ? 'Create an account. An admin approves new accounts before they can see any data.' : 'We will email you a link to set a new password.'}</p>
        {mode === 'up' && <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></label>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        {mode !== 'reset' && <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></label>}
        {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
        <button className="btn block" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        <div className="login-links">
          {mode !== 'in' && <button type="button" className="link" onClick={() => { setMode('in'); setMsg(null); }}>Back to sign in</button>}
          {mode === 'in' && <button type="button" className="link" onClick={() => { setMode('up'); setMsg(null); }}>Create an account</button>}
          {mode === 'in' && <button type="button" className="link" onClick={() => { setMode('reset'); setMsg(null); }}>Forgot password</button>}
        </div>
        <p className="small muted"><a href="?demo">Open the demo with sample data instead</a></p>
      </form>
    </div>
  );
}

export function SetNewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setMsg('Use at least 8 characters.');
    const { error } = await supabase!.auth.updateUser({ password: pw });
    if (error) return setMsg(error.message);
    onDone();
  };
  return (
    <div className="login">
      <form className="card login-card" onSubmit={save}>
        <h1>Set a new password</h1>
        <label>New password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></label>
        {msg && <p className="err">{msg}</p>}
        <button className="btn block">Save password</button>
      </form>
    </div>
  );
}

export function Pending() {
  const { user, signOut, reload } = useStore();
  return (
    <div className="login">
      <div className="card login-card">
        <h1>Waiting for access</h1>
        <p>You are signed in as <b>{user?.email}</b>. An admin needs to give you a role (Admin, Accounts payable or Legal) before you can see contracts.</p>
        <button className="btn block" onClick={() => reload()}>Check again</button>
        <button className="link" onClick={signOut}>Sign out</button>
      </div>
    </div>
  );
}
