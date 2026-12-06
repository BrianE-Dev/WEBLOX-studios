import type { Metadata } from 'next';
import StudioPage from '../../../features/marketing/studio-page';

export const metadata: Metadata = { title: 'Studio | WEBLOX Studios', description: 'Explore product interface studies and see how WEBLOX shapes digital products from idea to launch.' };
export default function Page() { return <StudioPage />; }
