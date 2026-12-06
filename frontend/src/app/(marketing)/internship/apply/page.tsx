import type { Metadata } from 'next';
import InternshipApplicationPage from '../../../../features/marketing/internship-application';

export const metadata: Metadata = { title: 'Internship application | WEBLOX Studios', description: 'Apply to contribute to practical WEBLOX studio work through the three-month internship program.' };
export default function Page() { return <InternshipApplicationPage />; }
