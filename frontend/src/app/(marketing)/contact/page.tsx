import type { Metadata } from 'next';
import { ContactPage } from '../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Let’s Build | webloxel', description: 'Start a project conversation with webloxel.' };
export default function Page() { return <ContactPage />; }
