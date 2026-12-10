import type { Metadata } from 'next';
import { MarketingPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Careers | webloxel', description: 'We are building a small, high-craft team.' };
export default function Page() { return <MarketingPage path="/careers" />; }
