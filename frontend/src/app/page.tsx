import type { Metadata } from 'next';
import HomePage from '../features/marketing/home-page';

export const metadata: Metadata = {
  title: 'webloxel | Technology Venture Studio',
  description: 'webloxel builds, launches, and scales digital products for global markets. Thoughtful systems, decisive execution, and engineering for lasting value.',
  alternates: { canonical: '/' },
};

export default function Page() {
  return <HomePage />;
}
