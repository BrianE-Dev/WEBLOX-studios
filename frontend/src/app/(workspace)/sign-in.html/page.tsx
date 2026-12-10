import type { Metadata } from 'next';
import InternSignInPage from '../../../features/auth/intern-sign-in';

export const metadata: Metadata = { title: 'Sign in | webloxel', robots: { index: false, follow: false } };

export default function Page() {
  return <InternSignInPage />;
}
