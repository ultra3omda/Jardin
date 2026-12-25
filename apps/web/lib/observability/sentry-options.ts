import { withoutPersonalData } from '@ecole-saas/shared';

import { sentryEnvironment } from './sentry-environment';

/** 10% of the pages: within the free plan of Sentry. */
const MEASURED_IN_PRODUCTION = 0.1;

/**
 * What the browser, the server and the edge all tell Sentry the same way.
 * Null without an address to write to: nothing is sent then.
 */
export function sentryOptions() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN_WEB;
  if (!dsn?.startsWith('https://')) return null;

  const nodeEnv = process.env.NODE_ENV ?? 'development';
  return {
    dsn,
    environment: sentryEnvironment(nodeEnv, process.env.NEXT_PUBLIC_WEB_URL),
    // The commit the image was built from: a browser cannot read the server's.
    release: process.env.NEXT_PUBLIC_RELEASE || undefined,
    tracesSampleRate: nodeEnv === 'production' ? MEASURED_IN_PRODUCTION : 0,
    // Not enough by itself: the library still sends the forms, the cookies and
    // the full address of the page.
    sendDefaultPii: false,
    beforeSend: withoutPersonalData,
    beforeSendTransaction: withoutPersonalData,
    // How long a click took leaves apart from the rest, named after what was
    // clicked: the field of a pupil, for one.
    beforeSendSpan: withoutPersonalData,
  };
}
