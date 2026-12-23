/**
 * Sentry init for the Next.js Edge runtime (V8 isolate — middleware on
 * the edge, edge Route Handlers, etc.).
 * Loaded by instrumentation.ts via dynamic import on the edge runtime.
 */
import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from '@/lib/observability/sentry-options';

const options = sentryOptions();

if (options) Sentry.init(options);
