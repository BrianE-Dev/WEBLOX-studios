import type { Metadata } from 'next';
import StudioPage from '../../../features/marketing/studio-page';

export const metadata: Metadata = { title: 'Studio | webloxel', description: 'Explore product interface studies and see how webloxel shapes digital products from idea to launch.' };
export default function Page() { return <StudioPage />; }
