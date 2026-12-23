import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { needsOnboarding } from '@/lib/auth/onboarding-gate';
import { restoreSession } from '@/lib/auth/session';

/**
 * Boot router — Phase D (auto-tenant).
 *
 * Tente un refresh silencieux du JWT :
 *  - Succès → hydrate AuthStore et redirige vers (app)/dashboard
 *  - Échec  → redirige directement vers (auth)/login
 *
 * Plus de pré-sélection d'établissement : le tenant est résolu côté API à
 * partir de l'email lors du login (sélecteur si l'email est multi-tenant).
 *
 * Affiche un spinner pendant le boot (~ <1s en pratique).
 */
export default function Index() {
  const router = useRouter();
  const setHydrated = useAuthStore((s) => s.setHydrated);

  useEffect(() => {
    async function boot() {
      // Tenter un refresh silencieux ; le tenant est résolu au login.
      await restoreSession();
      const { user, tenant } = useAuthStore.getState();

      if (!user) {
        router.replace('/(auth)/login');
        return;
      }

      if (needsOnboarding(user, tenant)) {
        router.replace('/(onboarding)/setup');
        return;
      }
      router.replace('/(app)/dashboard');
    }

    // V1.7-A2 fix : si boot() throw (ex: storage natif cassé sur web), on
    // hydrate quand même + redirige vers le login plutôt que de rester bloqué
    // sur le spinner.
    boot().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Boot router failed:', err);
      setHydrated(true);
      router.replace('/(auth)/login');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Spinner pendant le boot
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.navy[900],
      }}
    >
      <ActivityIndicator size="large" color={colors.ambre[500]} />
    </View>
  );
}
