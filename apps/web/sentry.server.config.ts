/**
 * Sentry init for the Next.js Node.js server runtime — Server Components,
 * Route Handlers, middleware running on Node, etc.
 * Loaded by instrumentation.ts via dynamic import on the nodejs runtime.
 */
import * as Sentry from '@sentry/nextjs';

import { sentryEnvironment } from '@/lib/observability/sentry-environment';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN_WEB;
const nodeEnv = process.env.NODE_ENV ?? 'development';

if (dsn && dsn.startsWith('https://')) {
  Sentry.init({
    dsn,
    environment: sentryEnvironment(nodeEnv, process.env.NEXT_PUBLIC_WEB_URL),
    // Set by compose.yml: the deployed commit.
    release: process.env.KLASSO_RELEASE || undefined,
    tracesSampleRate: nodeEnv === 'production' ? 0.1 : 0,
    sendDefaultPii: false,
  });
}
