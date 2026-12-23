import { isSignOutPending, onSignOutElsewhere } from './pending-sign-out';
import { endSession, isSessionOver, openAgain, renewSession } from './session';
import { useAuthStore } from './use-auth-store';

/**
 * Also the delay before a second try after a failure. Trying again after a 429
 * is harmless: the API does not count the calls it blocks.
 */
const CHECK_EVERY = 10_000;

/** A token is replaced this long before its end, or sooner if it is short-lived. */
const MARGIN = 60_000;
const LONGEST_MARGIN_SHARE = 1 / 3;

const MS_PER_SECOND = 1000;

/**
 * Keeps a valid token while a page of the back-office is open: gets the first
 * one, since a page starts without (it is never stored), then a new one shortly
 * before each one ends. Returns how to stop.
 *
 * `onFailure` is told why the page cannot open. Later failures are silent here:
 * the requests of the page report them.
 *
 * It looks at the clock often instead of setting one long timer, which would be
 * late after the computer has slept, and it tries again after a failure.
 *
 * It ends the session too, when the person signed out in another tab, or where
 * a sign-out could not reach the server.
 */
export function keepSessionAlive(onFailure: (error: unknown) => void): () => void {
  // No token means "not yet" only at first. Afterwards it means signed out, and
  // opening the session again would undo that.
  let isOpening = true;

  function check(): void {
    if (isSignOutPending()) return;
    const { currentToken, tokenReceivedAt } = useAuthStore.getState();
    if (currentToken) isOpening = false;
    if (currentToken ? !isEnding(currentToken, tokenReceivedAt) : !isOpening) return;
    renewSession().then(
      () => {
        isOpening = false;
      },
      (error: unknown) => {
        if (isOpening) onFailure(error);
        if (isSessionOver(error)) isOpening = false;
      },
    );
  }

  function start(): void {
    if (!isSignOutPending()) return check();
    isOpening = false;
    void endSession();
  }

  /** "Back" can show the page as it was left, without loading it again. */
  function handlePageShow(event: PageTransitionEvent): void {
    if (!event.persisted) return;
    isOpening = true;
    start();
  }

  const timer = setInterval(check, CHECK_EVERY);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', start);
  window.addEventListener('pageshow', handlePageShow);
  // A tab that was asleep hears of it late, when the work is done: somebody may
  // have signed in since, and ending the session would end theirs.
  const stopFollowing = onSignOutElsewhere(() =>
    isSignOutPending() ? void endSession() : openAgain(),
  );
  start();

  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('online', start);
    window.removeEventListener('pageshow', handlePageShow);
    stopFollowing();
  };
}

function isEnding(token: string, receivedAt: number | null): boolean {
  const lifetime = lifetimeOf(token);
  if (lifetime === null || receivedAt === null) return false;
  const margin = Math.min(MARGIN, lifetime * LONGEST_MARGIN_SHARE);
  return Date.now() >= receivedAt + lifetime - margin;
}

/**
 * How long a token lasts, in ms; `null` when it cannot be read. Only the
 * difference between its two dates counts: they come from the clock of the
 * server, and the one of the device may be wrong.
 */
function lifetimeOf(token: string): number | null {
  try {
    const payload = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/') ?? '';
    const { iat, exp } = JSON.parse(atob(payload)) as { iat?: unknown; exp?: unknown };
    if (typeof iat !== 'number' || typeof exp !== 'number') return null;
    return (exp - iat) * MS_PER_SECOND;
  } catch {
    return null;
  }
}
