/**
 * Sentry client-side init — runs in the browser bundle.
 * Auto-loaded by the Sentry Next.js build plugin via withSentryConfig.
 */
import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from '@/lib/observability/sentry-options';

const options = sentryOptions();

if (options) {
  Sentry.init({
    ...options,
    // A replay would film the screens, and the pupils written on them.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}
