/**
 * Sentry init for the Next.js Node.js server runtime — Server Components,
 * Route Handlers, middleware running on Node, etc.
 * Loaded by instrumentation.ts via dynamic import on the nodejs runtime.
 */
import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from '@/lib/observability/sentry-options';

const options = sentryOptions();

if (options) {
  // KLASSO_RELEASE is set by compose.yml: the deployed commit.
  Sentry.init({ ...options, release: process.env.KLASSO_RELEASE || options.release });
}
