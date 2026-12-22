/**
 * Security headers applied to every response served by Next.js.
 *
 * Plain ESM (not TypeScript) because `next.config.mjs` imports it before any
 * transpilation happens. Types live in `security-headers.d.mts`.
 *
 * CSP is intentionally permissive on script/style to accommodate shadcn/ui
 * inline styles and next-intl; tighten per-route as needed.
 */

const HSTS_VALUE = 'max-age=63072000; includeSubDomains';

/**
 * True when the build targets a real HTTPS origin: Vercel (`VERCEL=1`) or any
 * self-hosted deployment that sets `HTTPS_DEPLOYMENT=1` at build time.
 *
 * Off HTTPS (local dev, the http://localhost Playwright run) HSTS and
 * `upgrade-insecure-requests` would force-upgrade subresource/API requests to
 * https and break them, so both stay gated on this flag.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {boolean}
 */
export function isHttpsDeployment(env) {
  return env.VERCEL === '1' || env.HTTPS_DEPLOYMENT === '1';
}

/**
 * @param {{ httpsDeployment: boolean }} options
 * @returns {string[]}
 */
function buildCspDirectives({ httpsDeployment }) {
  return [
    "default-src 'self'",
    // Next.js requires 'unsafe-eval' in dev; 'unsafe-inline' covers
    // shadcn/ui CSS-in-JS and Tailwind inline styles.
    "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' https://fonts.gstatic.com",
    // API (custom domain api.klasso.tn, covered by *.klasso.tn) + Vercel preview URLs + Sentry tunnel.
    "connect-src 'self' https://*.klasso.tn wss://*.klasso.tn https://*.vercel.app https://o4505000000000000.ingest.sentry.io",
    "frame-src 'none'",
    "object-src 'none'",
    // Hardening: lock the document base, restrict form posts to same-origin
    // (all mutations go through fetch, never an HTML form action), and block
    // framing of our pages (clickjacking — complements X-Frame-Options).
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(httpsDeployment ? ['upgrade-insecure-requests'] : []),
  ];
}

/**
 * @param {{ httpsDeployment: boolean }} options
 * @returns {Array<{ key: string, value: string }>}
 */
export function buildSecurityHeaders({ httpsDeployment }) {
  return [
    {
      key: 'Content-Security-Policy',
      value: buildCspDirectives({ httpsDeployment }).join('; '),
    },
    {
      key: 'X-Frame-Options',
      value: 'DENY',
    },
    {
      key: 'X-Content-Type-Options',
      value: 'nosniff',
    },
    {
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=()',
    },
    // HSTS — 2 years, include subdomains (every *.klasso.tn host is HTTPS).
    // No `preload` (irreversible registry commitment — opt in deliberately later).
    ...(httpsDeployment ? [{ key: 'Strict-Transport-Security', value: HSTS_VALUE }] : []),
  ];
}
