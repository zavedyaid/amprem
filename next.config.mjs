/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // URL publik lama tetap sama: /statushd/api/* dipakai bot WhatsApp.
  async rewrites() {
    return [{ source: '/statushd/api/:path*', destination: '/api/statushd/:path*' }]
  },
  async headers() {
    return [{ source: '/statushd/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }]
  }
}

export default nextConfig
