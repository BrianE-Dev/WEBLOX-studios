import type { Metadata } from 'next';
import InternshipApplicationPage from '../../../../features/marketing/internship-application';

export const metadata: Metadata = { title: 'Internship application | webloxel', description: 'Apply to contribute to practical webloxel studio work through the three-month internship program.' };
export default function Page() { return <InternshipApplicationPage />; }
