'use client';

import { create } from 'zustand';

import { forgetSignOut } from './pending-sign-out';
import type { AuthSessionResponse, AuthTenant, AuthUser } from './types';

interface AuthState {
  /**
   * The token this session started with. It stays the same when the session is
   * renewed: many pages load their data in an effect that depends on it, and a
   * new value every quarter of an hour would reload them and wipe what the user
   * is typing. `lib/api` sends the current token whatever token it is given.
   */
  accessToken: string | null;
  /** The token to send now, and when it came (ms). For `lib/api` and `lib/auth`, not for pages. */
  currentToken: string | null;
  tokenReceivedAt: number | null;
  user: AuthUser | null;
  tenant: AuthTenant | null;
  /** Why the server could not be told that the person signs out: they are not, yet. */
  signOutFailure: unknown;
  isHydrated: boolean;
  /** A new session, or the same one (same token) after a change of the profile. */
  setSession: (session: AuthSessionResponse) => void;
  /** The session in progress, renewed. */
  setRenewedSession: (session: AuthSessionResponse) => void;
  setHydrated: (hydrated: boolean) => void;
  clear: () => void;
}

const NO_SESSION = {
  accessToken: null,
  currentToken: null,
  tokenReceivedAt: null,
  user: null,
  tenant: null,
  signOutFailure: null,
};

/**
 * Auth session store (Zustand) — access token stays in memory only.
 * The refresh token lives in an httpOnly cookie set by the Next.js Route
 * Handler proxy, so JavaScript never sees it (XSS-safe).
 */
export const useAuthStore = create<AuthState>((set) => ({
  ...NO_SESSION,
  isHydrated: false,
  setSession: ({ accessToken, user, tenant }) => {
    // An earlier sign-out left unfinished must not end the session that begins.
    forgetSignOut();
    set((state) => ({
      ...(accessToken !== state.accessToken && {
        accessToken,
        currentToken: accessToken,
        tokenReceivedAt: Date.now(),
      }),
      user,
      tenant,
      isHydrated: true,
    }));
  },
  setRenewedSession: ({ accessToken, user, tenant }) =>
    set((state) => ({
      accessToken: state.accessToken ?? accessToken,
      currentToken: accessToken,
      tokenReceivedAt: Date.now(),
      user,
      tenant,
      isHydrated: true,
    })),
  setHydrated: (hydrated) => set({ isHydrated: hydrated }),
  clear: () => set({ ...NO_SESSION, isHydrated: true }),
}));
