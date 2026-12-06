import type { Metadata } from 'next';
import { SignarolPage } from '../../../../features/marketing/marketing-page';

export const metadata: Metadata = { title: 'Signarol | WEBLOX Studios', description: "Signarol is WEBLOX's AI-powered coding interview intelligence platform." };
export default function Page() { return <SignarolPage />; }
