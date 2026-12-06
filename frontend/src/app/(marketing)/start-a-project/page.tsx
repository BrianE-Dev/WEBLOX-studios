import type { Metadata } from 'next';
import { ContactPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = {
  title: 'Start a Project | WEBLOX Studios',
  description: 'Tell WEBLOX Studios about your project and find a practical next step.',
};

export default function Page() {
  return <ContactPage />;
}
