const DAY_MS = 24 * 60 * 60_000;

/**
 * A session token or a link is kept that long after its own end: whoever follows an old link
 * still reads that it has expired, and not that it never existed.
 */
export const ENDED_KEPT_MS = 30 * DAY_MS;

/**
 * How long an account is known by the places it was used from. One number for two sides: the
 * sign-in page looks that far back (LoginAttemptsService), and the traces of the renewals are
 * removed once it no longer looks at them (purge-old-sessions.ts).
 */
export const USUAL_PLACE_MS = 90 * DAY_MS;
