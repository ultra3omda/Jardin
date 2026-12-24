/**
 * Security headers applied to every response served by Next.js.
 *
 * Plain ESM (not TypeScript) because `next.config.mjs` imports it before any
 * transpilation happens. Types live in `security-headers.d.mts`.
 *
 * The CSP lists what the product uses and nothing else: a new outside service
 * needs its origin here, with a test, or the browser blocks it silently.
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

/** Anti-spam check of the demo form: a script and the frame it opens. */
const TURNSTILE = 'https://challenges.cloudflare.com';

/**
 * Signed links to stored files (uploads from the browser). The bucket name is
 * part of the host, hence the wildcard.
 */
const STORAGE_SIGNED = 'https://*.r2.cloudflarestorage.com';

/** Stored images: the public storage address, or a Klasso domain in front of it. */
const STORED_IMAGES = 'https://*.r2.dev https://klasso.tn https://*.klasso.tn';

/**
 * Origin the browser sends error reports to, read from the Sentry DSN of the
 * build. Null without a usable DSN: Sentry is then switched off.
 *
 * @param {string | undefined} dsn
 * @returns {string | null}
 */
function sentryIngestOrigin(dsn) {
  if (!dsn || !URL.canParse(dsn)) return null;
  const { protocol, origin } = new URL(dsn);
  return protocol === 'https:' ? origin : null;
}

/**
 * The API the site was built with, and its live messages: another address than a Klasso one on
 * the computer of a developer and in the CI.
 *
 * @param {string | undefined} apiUrl
 * @returns {string[]}
 */
function apiOrigins(apiUrl) {
  if (!apiUrl || !URL.canParse(apiUrl)) return [];
  const { origin } = new URL(apiUrl);
  return [origin, origin.replace(/^http/, 'ws')];
}

/**
 * @param {import('./security-headers.mjs').SecurityHeaderOptions} options
 * @returns {string[]}
 */
function buildCspDirectives({ httpsDeployment, development = false, sentryDsn, apiUrl }) {
  const connect = [
    "'self'",
    'https://*.klasso.tn',
    'wss://*.klasso.tn',
    ...apiOrigins(apiUrl),
    STORAGE_SIGNED,
    sentryIngestOrigin(sentryDsn),
  ];
  return [
    "default-src 'self'",
    // 'unsafe-inline': Next.js inlines the page data. 'unsafe-eval': hot
    // reload of `next dev`, nothing in a production build.
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''} ${TURNSTILE}`,
    "style-src 'self' 'unsafe-inline'",
    // blob: preview of a photo being chosen.
    `img-src 'self' data: blob: ${STORED_IMAGES}`,
    // next/font serves the Google fonts from our own origin.
    "font-src 'self'",
    `connect-src ${connect.filter(Boolean).join(' ')}`,
    `frame-src ${TURNSTILE}`,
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
 * @param {import('./security-headers.mjs').SecurityHeaderOptions} options
 * @returns {Array<{ key: string, value: string }>}
 */
export function buildSecurityHeaders(options) {
  const { httpsDeployment } = options;
  return [
    {
      key: 'Content-Security-Policy',
      value: buildCspDirectives(options).join('; '),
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
