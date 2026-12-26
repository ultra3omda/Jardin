import { withSentryConfig } from '@sentry/nextjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import createNextIntlPlugin from 'next-intl/plugin';
import { buildSecurityHeaders, isHttpsDeployment } from './security-headers.mjs';

// V0 — i18n. Bilingual FR/AR via /fr and /ar sub-paths (next-intl middleware).
const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

// Monorepo root: lets the standalone output trace files hoisted to the
// workspace root (pnpm) and the `@ecole-saas/shared` package.
const MONOREPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Security headers live in ./security-headers.mjs (unit-tested there).
const securityHeaders = buildSecurityHeaders({
  httpsDeployment: isHttpsDeployment(process.env),
  development: process.env.NODE_ENV === 'development',
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN_WEB,
  apiUrl: process.env.NEXT_PUBLIC_API_URL,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server bundle (.next/standalone) for the Docker image.
  output: 'standalone',
  // The second one is on every page, and written for Safari 16.4: on an older iPhone, nothing
  // answered any more (e2e/older-phones.spec.ts).
  transpilePackages: ['@ecole-saas/shared', 'intl-messageformat'],
  async headers() {
    return [
      {
        // Apply security headers to all routes.
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        // Next asks a browser to check a picture again on every page: the logo of a demo school
        // came half a second after the menu.
        source: '/:folder(demo|landing|illustrations|captures)/:picture*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
      },
    ];
  },
  // Every picture is shipped at its final size, so nothing needs the image
  // converter: this turns off its public address, /_next/image.
  images: { unoptimized: true },
  experimental: {
    outputFileTracingRoot: MONOREPO_ROOT,
    // Pages are built once, with the site: nothing visitors ask for may add
    // files to the disk of the server.
    isrFlushToDisk: false,
    // V1.6 — typedRoutes désactivé. Les re-exports thin `/t/[slug]/X` →
    // import de `/X/page` cassent l'inférence du union Route (next-typed-routes
    // n'attend pas qu'un page.tsx en importe un autre). Trade-off accepté :
    // on perd la check compile-time des liens internes (catches typos comme
    // `/dashbaord`). Pourra être réactivé V11 quand on extraira les pages
    // V1.5 en composants client réutilisables (cross-page imports supprimés).
    // typedRoutes: true,
  },
};

// Compose: next config → next-intl → Sentry (outermost so its build
// plugin wraps the i18n-augmented config). Order matters.
export default withSentryConfig(withNextIntl(nextConfig), {
  // Silence Sentry's build-plugin logs in local dev; keep them in CI.
  silent: !process.env.CI,
  // Strip Sentry's verbose console.log from the client bundle in prod.
  disableLogger: true,
  // Helps Sentry locate static chunks when uploading sourcemaps.
  widenClientFileUpload: true,
  // Tunnel ad-blocker-friendly path; harmless if not needed.
  tunnelRoute: '/monitoring',
});
