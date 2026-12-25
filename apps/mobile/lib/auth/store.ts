import { create } from 'zustand';
import { setAccessToken } from '@/lib/api/client';
import type { AuthUser, AuthTenant } from '@/lib/auth/types';
import { speakAsIn } from '@/lib/i18n';
import { useTenantStore } from '@/lib/tenant/store';
import { queryClient } from '@/lib/query-client';

/** Why the last session was closed; the login screen explains the ones the user did not ask for. */
export type SessionEndReason = 'expired' | 'logout' | 'password-changed' | 'account-deleted';

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  tenant: AuthTenant | null;
  /** True once the app knows whether someone is logged in. */
  isHydrated: boolean;
  /** A session is stored on this device, but the API could not be reached to open it. */
  isUnreachable: boolean;
  endReason: SessionEndReason | null;
  setSession: (session: {
    accessToken: string;
    user: AuthUser;
    tenant: AuthTenant | null;
  }) => void;
  /** What somebody has just changed of their own account. */
  patchUser: (patch: Partial<AuthUser>) => void;
  /** Partially update the current tenant (e.g. after onboarding completion). */
  patchTenant: (patch: Partial<AuthTenant>) => void;
  clear: (reason?: SessionEndReason | null) => void;
  setHydrated: (v: boolean) => void;
}

/**
 * Auth store mobile — access token en mémoire uniquement.
 * Le refresh token est dans SecureStore (expo-secure-store).
 *
 * setSession est LE point de passage de tous les flux (login, demo-login,
 * renouvellement ; cf. lib/auth/session.ts), donc il porte trois effets
 * transverses, que clear() défait :
 *  1. Si l'identité change (autre userId), on vide le cache React Query —
 *     les query keys sont tenant-agnostiques, sans ça l'utilisateur suivant
 *     verrait les données en cache du tenant précédent (ex: démo École
 *     affichant les classes du Jardin d'enfants).
 *  2. On synchronise le TenantStore (slug/nom/brand) depuis la réponse auth,
 *     pour que le thème white-label s'applique dès la connexion et survive
 *     au cold start (le boot refresh repasse par ici).
 *  3. On donne le jeton d'accès au client API, pour que les deux ne divergent
 *     jamais.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  tenant: null,
  isHydrated: false,
  isUnreachable: false,
  endReason: null,
  setSession: ({ accessToken, user, tenant }) => {
    setAccessToken(accessToken);
    if (get().user?.id !== user.id) {
      queryClient.clear();
    }
    if (tenant) {
      useTenantStore.getState().setTenant(tenant.slug, tenant.name, tenant.brand);
    }
    set({ accessToken, user, tenant, isHydrated: true, isUnreachable: false, endReason: null });
  },
  patchUser: (patch) => set(({ user }) => (user ? { user: { ...user, ...patch } } : {})),
  patchTenant: (patch) =>
    set((s) => {
      if (!s.tenant) return s;
      const tenant = { ...s.tenant, ...patch };
      if (patch.name !== undefined || patch.brand !== undefined) {
        useTenantStore.getState().setTenant(tenant.slug, tenant.name, tenant.brand);
      }
      return { tenant };
    }),
  clear: (reason = null) => {
    setAccessToken(null);
    queryClient.clear();
    useTenantStore.getState().clear();
    set({
      accessToken: null,
      user: null,
      tenant: null,
      isHydrated: true,
      isUnreachable: false,
      endReason: reason,
    });
  },
  setHydrated: (v) => set({ isHydrated: v }),
}));

/** The app speaks in the words of the school whose session is open. */
useAuthStore.subscribe(({ tenant }) => speakAsIn(tenant?.type));
