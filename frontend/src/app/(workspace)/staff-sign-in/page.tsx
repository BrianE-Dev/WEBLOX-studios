import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import StaffSignInPage from '../../../features/auth/staff-sign-in';

export const metadata: Metadata = { title: 'Invitation activation | WEBLOX Studios', robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (!('invite' in params) && !('activated' in params)) redirect('/sign-in');
  return <StaffSignInPage
    email={typeof params.email === 'string' ? params.email : ''}
    invite={typeof params.invite === 'string' ? params.invite : ''}
    hasInvite={'invite' in params}
    activated={'activated' in params}
  />;
}
