import type { Metadata } from 'next';
import { ContactPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Let’s Build | WEBLOX Studios', description: 'Start a project conversation with WEBLOX Studios.' };
export default function Page() { return <ContactPage />; }
