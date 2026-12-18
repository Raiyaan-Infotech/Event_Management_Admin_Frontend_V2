import type { NextConfig } from "next";

// Strip any /api/vN suffix to get the bare backend origin (e.g. http://localhost:5000)
// This is used for the /uploads/* rewrite so local images load via same-origin proxy.
const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
const backendOrigin = rawApiUrl.replace(/\/api(\/v\d+)?\/?$/, "").replace(/\/$/, "") || "http://localhost:5000";

/**
 * Security headers on every page (2026-12-18, AI-CHECKLIST #8). Vercel adds only
 * HSTS by itself. These stop the site being shown inside another site's frame
 * (clickjacking: a hidden admin page under a fake button), stop browsers guessing
 * a file's type, and keep full URLs out of the Referer sent to other sites.
 * Framing by this same site stays allowed (previews, srcdoc editors).
 */
const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Use axios pre-built browser bundle — no Node.js built-ins (http2/zlib/etc)
      config.resolve.alias = {
        ...config.resolve.alias,
        axios: require.resolve('axios/dist/browser/axios.cjs'),
      };
    }
    return config;
  },
  /**
   * The SAME axios alias as `webpack()` above, for Turbopack.
   *
   * `next dev --turbo` (the `dev` script) does not run the `webpack()`
   * function at all — that key only applies to `next build`/`next start`.
   * Without this, every dev session was shipping the Node-targeted axios
   * build to the browser, dragging in polyfills for `http`/`https`/`zlib`/
   * `stream` that `api-client.ts` (imported by nearly every page and hook)
   * never needed — extra bytes parsed on EVERY route, not just one.
   */
  turbopack: {
    resolveAlias: {
      axios: 'axios/dist/browser/axios.cjs',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
  async redirects() {
    return [
      {
        // Old saved links used /api/uploads/…; that was a function doing the same
        // job as the /uploads rewrite below. A redirect costs no function call
        // (Vercel review 2026-12-19).
        source: "/api/uploads/:path*",
        destination: "/uploads/:path*",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        // Proxy /uploads/* requests to the backend so images (avatars, logos, etc.) load correctly
        source: "/uploads/:path*",
        destination: `${backendOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
