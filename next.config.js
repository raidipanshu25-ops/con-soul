/** @type {import('next').NextConfig} */
const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://checkout.razorpay.com https://*.clerk.accounts.dev https://*.clerk.com https://clerk.consoulindia.social https://challenges.cloudflare.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://i.ibb.co https://images.unsplash.com https://img.clerk.com https://lh3.googleusercontent.com https://www.google-analytics.com https://www.googletagmanager.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://api.imgbb.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://api.razorpay.com https://lumberjack.razorpay.com https://*.clerk.accounts.dev https://*.clerk.com https://clerk.consoulindia.social https://vitals.vercel-insights.com",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
  "form-action 'self' https://accounts.google.com https://api.razorpay.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig = {
  experimental: {
    turbopackUseSystemTlsCerts: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000, // 30 days cache for optimized remote/local images
    remotePatterns: [
      { protocol: 'https', hostname: 'i.ibb.co' },
      { protocol: 'https', hostname: 'img.clerk.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(self)' },
          // NOTE: Do NOT add includeSubDomains or preload until https://www.consoulindia.social TLS cert is fixed in Vercel Domains
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          // Ship CSP in Report-Only mode first to verify zero breakage across Next.js, Clerk, Razorpay, GTM & ImgBB
          { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
        ],
      },
      ...[
        '/ambassador',
        '/ambassador/:path*',
        '/dashboard',
        '/dashboard/:path*',
        '/my-trips',
        '/my-trips/:path*',
        '/profile',
        '/auth/:path*',
        '/sign-in',
        '/sign-in/:path*',
        '/trip/:id/join',
        '/trip/:id/review',
      ].map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
  async redirects() {
    return [
      { source: '/privacy', destination: '/privacy-policy', permanent: true },
      { source: '/refund', destination: '/refund-policy', permanent: true },
      { source: '/cancellation', destination: '/refund-policy', permanent: true },
      { source: '/cancellation-policy', destination: '/refund-policy', permanent: true },
      { source: '/terms-and-conditions', destination: '/terms', permanent: true },
      { source: '/terms-of-service', destination: '/terms', permanent: true },
      { source: '/tos', destination: '/terms', permanent: true },
      // Consolidate duplicate /upcoming-trips/:id directly to canonical /trip/:id
      { source: '/upcoming-trips/:id', destination: '/trip/:id', permanent: true },
    ];
  },
};

module.exports = nextConfig;
