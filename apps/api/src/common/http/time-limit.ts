/** Longer than any of them needs, and short enough for the person who waits. */
const OUTSIDE_SERVICE_MS = 10_000;

/**
 * For a `fetch` to a service outside, such as mail, SMS or push: it then fails
 * instead of waiting. Without it, one that no longer answers holds the request
 * that called it for five minutes.
 */
export function outsideServiceLimit(): AbortSignal {
  return AbortSignal.timeout(OUTSIDE_SERVICE_MS);
}
