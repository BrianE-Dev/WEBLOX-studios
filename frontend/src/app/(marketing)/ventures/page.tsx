import type { Metadata } from 'next';
import { MarketingPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Ventures | WEBLOX Studios', description: 'We build focused technology businesses around real opportunities.' };
export default function Page() { return <MarketingPage path="/ventures" />; }
