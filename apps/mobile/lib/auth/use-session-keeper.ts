import { useEffect } from 'react';
import { AppState } from 'react-native';
import { accessTokenLife } from '@/lib/api/client';
import { renewSession } from './session';
import { useAuthStore } from './store';

/** Renew about a minute early, so that nobody waits for it. */
const RENEW_BEFORE_EXPIRY_MS = 60_000;

/** Spreads renewals: a whole school shares one address, and the API limits calls per address. */
const MAX_JITTER_MS = 30_000;

/**
 * Keeps the session fresh while the app is in use: shortly before the access
 * token expires, and when the app comes back to the foreground. A call that
 * meets an expired token renews it anyway (see lib/api/client.ts).
 */
export function useSessionKeeper(): void {
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function schedule(): void {
      clearTimeout(timer);
      const life = accessTokenLife();
      if (!life || !Number.isFinite(life.remainingMs)) return;
      const margin = Math.min(
        RENEW_BEFORE_EXPIRY_MS + Math.random() * MAX_JITTER_MS,
        life.lifetimeMs / 2,
      );
      timer = setTimeout(renewIfInUse, Math.max(0, life.remainingMs - margin));
    }

    function renewIfInUse(): void {
      if (AppState.currentState === 'active') void renewSession();
    }

    schedule();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedule();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [accessToken]);
}
