/**
 * A sign-out the server has not heard of yet. Only the server can remove the
 * cookie of the session: until it does, whoever opens Klasso on this device is
 * signed in. The note stays in the browser when the tab is closed, so that the
 * next page finishes the work, and the other tabs see it being written.
 */
const NOTE = 'klasso.signing-out';

export function isSignOutPending(): boolean {
  return withStorage((storage) => storage.getItem(NOTE) !== null) ?? false;
}

export function noteSignOut(): void {
  withStorage((storage) => storage.setItem(NOTE, 'yes'));
}

export function forgetSignOut(): void {
  withStorage((storage) => storage.removeItem(NOTE));
}

/** Calls back when another tab of the browser signs out. Returns how to stop. */
export function onSignOutElsewhere(callback: () => void): () => void {
  function handleStorage({ key, newValue }: StorageEvent): void {
    if (key === NOTE && newValue) callback();
  }
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
}

/** A browser may forbid the storage; signing out then works without the note. */
function withStorage<T>(use: (storage: Storage) => T): T | undefined {
  try {
    return use(window.localStorage);
  } catch {
    return undefined;
  }
}
