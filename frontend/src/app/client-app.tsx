'use client';

import dynamic from 'next/dynamic';

const App = dynamic(() => import('../legacy/App.tsx'), { ssr: false });

export default function ClientApp() {
  return <App />;
}
