import type { Metadata } from 'next';
import InternshipPage from '../../../features/marketing/internship-page';

export const metadata: Metadata = { title: 'WEBLOX Internship Program | WEBLOX Studios', description: 'Build practical experience through real studio work, structured mentorship, and hands-on contribution in the WEBLOX Internship Program.' };
export default function Page() { return <InternshipPage />; }
