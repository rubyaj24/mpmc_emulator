/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  // Dev-only Next.js badge: keep it away from the Help button (bottom left) and chat (bottom right).
  devIndicators: { position: 'top-left' },
};

module.exports = nextConfig;
