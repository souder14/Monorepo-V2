/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Prevent Prisma from being bundled - it needs to run as a native module
  serverExternalPackages: ['@prisma/client', 'prisma'],
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Ensure Prisma client is not bundled
      config.externals.push('@prisma/client');
    }
    return config;
  },
};

module.exports = nextConfig;
