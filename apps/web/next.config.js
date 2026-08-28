/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@rotationtv/ui',
    '@rotationtv/types',
    '@rotationtv/database',
    '@rotationtv/auth',
    '@rotationtv/payments',
    '@rotationtv/livekit',
    '@rotationtv/gifts',
    '@rotationtv/filters',
    '@rotationtv/ledger',
    '@rotationtv/automation',
  ],
  images: {
    domains: ['xynkgaxfwvpcixissxdz.supabase.co'],
  },
};
module.exports = nextConfig;
