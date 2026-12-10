import type { Metadata } from 'next';
import { MarketingPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Insights | webloxel', description: 'A publishing space being prepared for thoughtful product and engineering work.' };
export default function Page() { return <MarketingPage path="/insights" />; }
