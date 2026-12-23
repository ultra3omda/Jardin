/**
 * Sentry bootstrap — MUST be imported as the very first line in main.ts,
 * before AppModule. Sentry patches Node's HTTP / Express libraries at
 * import time; loading any other code first means missing instrumentation.
 *
 * Reads SENTRY_DSN_API + NODE_ENV from process.env directly (ConfigService
 * isn't available yet at this point in the boot).
 *
 * If SENTRY_DSN_API is missing, this is a no-op. We deliberately don't
 * throw so that local dev / CI without Sentry still boots cleanly.
 */
import { withoutPersonalData } from '@ecole-saas/shared';
import * as Sentry from '@sentry/nestjs';

const dsn = process.env.SENTRY_DSN_API;
const nodeEnv = process.env.NODE_ENV ?? 'development';

if (dsn && dsn.startsWith('https://')) {
  Sentry.init({
    dsn,
    // Preprod and production both run with NODE_ENV=production; compose.yml
    // names the environment and the deployed commit.
    environment: process.env.SENTRY_ENVIRONMENT || nodeEnv,
    // 10% sampling in prod — fits the Sentry free tier (10k perf events
    // / mo) while still giving meaningful visibility. 0% elsewhere.
    tracesSampleRate: nodeEnv === 'production' ? 0.1 : 0,
    // Not enough by itself: the library still sends the body of each request,
    // its headers, its cookies and the address of the visitor.
    sendDefaultPii: false,
    beforeSend: withoutPersonalData,
    beforeSendTransaction: withoutPersonalData,
    release: process.env.KLASSO_RELEASE || undefined,
  });
} else {
  // eslint-disable-next-line no-console
  console.log('[sentry] SENTRY_DSN_API missing — error reporting disabled.');
}
