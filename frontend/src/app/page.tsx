import type { Metadata } from 'next';
import HomePage from '../features/marketing/home-page';

export const metadata: Metadata = {
  title: 'WEBLOX Studios | Technology Venture Studio',
  description: 'WEBLOX Studios builds, launches, and scales digital products for global markets. Thoughtful systems, decisive execution, and engineering for lasting value.',
  alternates: { canonical: '/' },
};

export default function Page() {
  return <HomePage />;
}
