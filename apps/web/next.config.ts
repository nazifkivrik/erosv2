import type { NextConfig } from 'next'

const nextConfig: NextConfig = {

 allowedDevOrigins: ['192.168.10.10'],

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.theporndb.net',
      },
      {
        protocol: 'https',
        hostname: 'thumb.theporndb.net',
      },
    ],
  },

  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*',
      },
    ]
  },
  turbopack: {},
}

export default nextConfig
