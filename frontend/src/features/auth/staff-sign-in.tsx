'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { authRequest } from '../../lib/api-client';
import { AuthShell } from './auth-shell';

type Account = { accountType: string };
const fieldClass = 'mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10';

type StaffSignInPageProps = {
  email?: string;
  invite?: string;
  hasInvite?: boolean;
  activated?: boolean;
};

export default function StaffSignInPage({ email: initialEmail = '', invite: initialInvite = '', hasInvite = false, activated = false }: StaffSignInPageProps) {
  const [invite, setInvite] = useState(initialInvite);
  const [activating, setActivating] = useState(hasInvite);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState(activated ? 'Account activated. Sign in with your new password.' : hasInvite && !initialInvite ? 'This invitation link is incomplete.' : '');
  const [success, setSuccess] = useState(activated);
  const [busy, setBusy] = useState(false);

  function switchToSignIn() {
    setInvite(''); setActivating(false); setPassword(''); setConfirmPassword(''); setNotice(''); setSuccess(false);
    window.history.replaceState({}, '', '/staff-sign-in');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(''); setSuccess(false); setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    try {
      if (activating) {
        if (!invite) throw new Error('This invitation link is incomplete.');
        if (password !== confirmPassword) throw new Error('The passwords do not match.');
        await authRequest('/activate', { method: 'POST', body: JSON.stringify({ email: normalizedEmail, password, invite }) });
        setInvite(''); setPassword(''); setConfirmPassword(''); setActivating(false); setEmail(normalizedEmail);
        window.history.replaceState({}, '', '/staff-sign-in');
        setNotice('Account activated. Sign in with your new password.'); setSuccess(true);
        return;
      }
      const { account } = await authRequest<{ account: Account }>('/login', { method: 'POST', body: JSON.stringify({ email: normalizedEmail, password }) });
      if (!['staff', 'marketing_lead', 'marketer'].includes(account.accountType)) {
        await authRequest('/logout', { method: 'POST' });
        throw new Error('This account uses the staff administrator page.');
      }
      window.location.assign(account.accountType === 'staff' ? '/staff-dashboard' : '/marketing');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not sign in. Please try again.');
    } finally { setBusy(false); }
  }

  return <AuthShell
    eyebrow={activating ? 'Invitation setup' : 'Secure staff access'}
    title={activating ? 'Set up your account' : 'Sign in'}
    description={activating ? 'Choose a password to activate your invited WEBLOX staff account.' : 'Sign in with your staff email and password.'}
  >
    <form onSubmit={submit} className="mt-8 grid gap-4">
      <label className="text-sm font-medium text-zinc-300">Email address
        <input className={fieldClass} name="email" type="email" autoComplete="username" placeholder="you@example.com" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="text-sm font-medium text-zinc-300">Password
        <input className={fieldClass} name="password" type="password" autoComplete={activating ? 'new-password' : 'current-password'} placeholder={activating ? 'Create a password' : 'Enter your password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {activating && <label className="text-sm font-medium text-zinc-300">Confirm password
        <input className={fieldClass} name="confirmPassword" type="password" autoComplete="new-password" placeholder="Re-enter your password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
      </label>}
      <button className="mt-1 rounded-full bg-white px-5 py-3.5 font-semibold text-slate-950 transition hover:bg-violet-100 disabled:opacity-60" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : activating ? 'Activate account →' : 'Sign in →'}
      </button>
    </form>
    {activating && <button type="button" onClick={switchToSignIn} className="mt-5 w-full text-center text-sm text-violet-300 transition hover:text-white">Already set a password? Sign in</button>}
    {notice && <div className={'mt-5 rounded-xl border p-4 text-sm '+(success ? 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200' : 'border-rose-300/20 bg-rose-400/10 text-rose-200')} role="status" aria-live="polite">{notice}</div>}
    <div className="mt-6 flex justify-between gap-3 text-sm">
      <Link href="/" className="text-zinc-500 transition hover:text-white">WEBLOX Studios</Link>
      <Link href="/staff-admin" className="text-zinc-500 transition hover:text-white">Staff administrator</Link>
    </div>
  </AuthShell>;
}
