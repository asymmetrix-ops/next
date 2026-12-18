/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [
      "www.asymmetrix.info",
      "asymmetrix.info",
      "www.asymmetrixintelligence.com",
    ],
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },
  // Webpack configuration for server-only dependencies
  webpack: (config, { isServer, dev }) => {
    if (isServer) {
      const existingExternals = Array.isArray(config.externals)
        ? config.externals
        : [];

      // Always keep yahoo-finance2 external so Next.js doesn't try to bundle its test-only deps
      config.externals = [...existingExternals, "yahoo-finance2"];

      if (!dev) {
        // Only mark as external in production builds to avoid bundling issues
        config.externals.push(
          "@sparticuz/chromium",
          "puppeteer-core",
          "puppeteer"
        );
      }
    }
    return config;
  },
  // Performance optimizations
  // Compression
  compress: true,
  // Power by header
  poweredByHeader: false,
  async headers() {
    return [
      {
        // All non-asset routes: no-store to avoid stale HTML/data
        source: "/((?!_next/(?:static|image)|images|icons).*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          // CSP in report-only mode first (does not block anything)
          {
            key: "Content-Security-Policy-Report-Only",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https: wss:; frame-src 'self' https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https:; object-src 'none'",
          },
          // Do NOT cache HTML/data responses to avoid stale content after deploys
          {
            key: "Cache-Control",
            value: "no-store",
          },
        ],
      },
      {
        // Contributor portal: never indexed, cached or snippeted (links are private, per company)
        source: "/contributor-crm/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet, noimageindex",
          },
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
        ],
      },
      {
        // Explicitly ensure Next data JSON is never cached
        source: "/_next/data/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store",
          },
        ],
      },
      // Specific headers for static assets
      {
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/_next/image(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/images/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/icons/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/test",
        destination: "/",
        permanent: false,
      },
      {
        source: "/register",
        destination: "/login",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
