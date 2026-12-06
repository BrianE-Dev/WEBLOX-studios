import './globals.css'
import '../legacy/components/image-library.css'

export const metadata = {
  title: 'WEBLOX Studios | Technology Venture Studio',
  description: 'WEBLOX Studios builds, launches, and scales digital products for global markets.',
  metadataBase: new URL('https://weblox.io'),
  icons: { icon: '/assets/weblox-app-icon.png', apple: '/assets/weblox-app-icon.png' },
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'WEBLOX Studios',
    title: 'WEBLOX Studios | Technology Venture Studio',
    description: 'WEBLOX Studios builds, launches, and scales digital products for global markets.',
    url: '/',
    images: [{ url: '/assets/weblox-logo.png', alt: 'WEBLOX Studios' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WEBLOX Studios | Technology Venture Studio',
    description: 'WEBLOX Studios builds, launches, and scales digital products for global markets.',
    images: ['/assets/weblox-logo.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'WEBLOX Studios',
            url: 'https://weblox.io/',
            logo: 'https://weblox.io/assets/weblox-logo.png',
            description: 'A technology venture studio building, launching, and scaling digital products in global markets.',
          }),
        }} />
      </body>
    </html>
  );
}
