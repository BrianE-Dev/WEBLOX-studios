'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { authRequest } from '../../lib/api-client';
import { AuthShell } from './auth-shell';

type Account = { accountType: string };
type Workspace = 'staff' | 'marketer' | 'management' | 'intern';

const workspaces: { value: Workspace; label: string; description: string }[] = [
  { value: 'staff', label: 'Staff', description: 'Studio team workspace' },
  { value: 'marketer', label: 'Marketer', description: 'Marketing workspace' },
  { value: 'management', label: 'Management', description: 'Administrator workspace' },
  { value: 'intern', label: 'Intern', description: 'Intern portal' },
];

const roleTypes: Record<Workspace, string[]> = {
  staff: ['staff'],
  marketer: ['marketer', 'marketing_lead'],
  management: ['admin', 'master_admin'],
  intern: ['intern'],
};

const fieldClass = 'mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10';

export default function InternSignInPage() {
  const [workspace, setWorkspace] = useState<Workspace | ''>('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    setNotice('');
    setBusy(true);
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email')).trim().toLowerCase();
    try {
      const { account } = await authRequest<{ account: Account }>('/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: values.get('password') }),
      });
      if (!roleTypes[workspace].includes(account.accountType)) {
        await authRequest('/logout', { method: 'POST' }).catch(() => undefined);
        throw new Error(`This account is not registered for ${workspaces.find((item) => item.value === workspace)?.label}. Choose the correct workspace and try again.`);
      }
      const destinations: Record<string, string> = {
        staff: '/staff-dashboard',
        marketer: '/marketing',
        marketing_lead: '/marketing',
        admin: '/staff-admin',
        master_admin: '/master-admin',
        intern: '/intern-portal',
      };
      window.location.assign(destinations[account.accountType] || '/');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <AuthShell eyebrow="webloxel workspace" title="Sign in" description="Choose your workspace. We'll take you to the right place after you sign in.">
    <form onSubmit={submit} className="mt-8 grid gap-4">
      <label className="text-sm font-medium text-zinc-300">I am signing in as
        <select className={`${fieldClass} workspace-select`} name="workspace" value={workspace} onChange={(event) => { setWorkspace(event.target.value as Workspace | ''); setNotice(''); }} required>
          <option value="" disabled>Select a workspace</option>
          {workspaces.map((item) => <option value={item.value} key={item.value}>{item.label} - {item.description}</option>)}
        </select>
      </label>
      {workspace && <div className="signin-fields grid gap-4">
        <label className="text-sm font-medium text-zinc-300">Email address<input className={fieldClass} required type="email" name="email" autoComplete="username" placeholder="you@example.com" /></label>
        <label className="text-sm font-medium text-zinc-300">Password<input className={fieldClass} required type="password" name="password" autoComplete="current-password" placeholder="Enter your password" /></label>
        <button type="submit" disabled={busy} className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 font-semibold text-slate-950 transition hover:bg-violet-100 disabled:opacity-60">{busy ? 'Signing in...' : 'Continue'}{!busy && <ArrowUpRight size={16}/>}</button>
      </div>}
    </form>
    {notice && <p role="status" aria-live="polite" className="mt-5 rounded-xl border border-rose-300/20 bg-rose-400/10 p-4 text-sm text-rose-200">{notice}</p>}
    {workspace === 'intern' && <p className="mt-5 text-xs leading-5 text-zinc-500">Need to apply? <Link href="/internship/apply" className="text-violet-300 transition hover:text-white">Visit the internship page <ArrowUpRight className="inline" size={12}/></Link></p>}
    <div className="mt-6 flex justify-between text-sm"><Link href="/" className="text-zinc-500 transition hover:text-white">webloxel</Link><Link href="/internship" className="text-zinc-500 transition hover:text-white">Internship</Link></div>
  </AuthShell>;
}
