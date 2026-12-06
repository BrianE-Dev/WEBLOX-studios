import type { NextConfig } from 'next';
import { resolve } from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: resolve(process.cwd(), '..') },
  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return [];
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    return [{ source: '/api/:path*', destination: `${backendUrl}/api/:path*` }];
  },
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
