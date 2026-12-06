import type { Metadata } from 'next';
import { MarketingPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Services | WEBLOX Studios', description: 'Digital products, websites, and platforms built with venture-studio discipline.' };
export default function Page() { return <MarketingPage path="/services" />; }
