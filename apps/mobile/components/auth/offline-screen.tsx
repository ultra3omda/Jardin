import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, View } from 'react-native';
import { Button, EmptyState, colors } from '@klasso/ui-mobile';
import { logout } from '@/lib/api/auth';
import { restoreSession } from '@/lib/auth/session';

const MAX_WIDTH = 420;

/** Calls back when the browser says the network has returned; a phone has no such event. */
function onNetworkBack(callback: () => void): () => void {
  if (Platform.OS !== 'web') return () => undefined;
  globalThis.addEventListener('online', callback);
  return () => globalThis.removeEventListener('online', callback);
}

/**
 * Shown instead of the login form when a session is stored on the device but
 * the API cannot be reached: nobody has been logged out.
 */
export function OfflineScreen() {
  const [isRetrying, setRetrying] = useState(false);
  const [isLoggingOut, setLoggingOut] = useState(false);

  const retry = useCallback(async () => {
    setRetrying(true);
    await restoreSession();
    setRetrying(false);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void retry();
    });
    const stopListening = onNetworkBack(() => void retry());
    return () => {
      subscription.remove();
      stopListening();
    };
  }, [retry]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
    >
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 8 }}>
        <View accessibilityRole="alert">
          <EmptyState
            icon="cloud-offline-outline"
            title="Hors connexion"
            description="Klasso n'arrive pas à joindre le serveur. Votre session est conservée : vérifiez votre réseau, puis réessayez."
          />
        </View>
        <Button
          label="Réessayer"
          onPress={() => void retry()}
          loading={isRetrying}
          disabled={isLoggingOut}
        />
        <Button
          label="Se déconnecter"
          variant="ghost"
          onPress={() => {
            setLoggingOut(true);
            void logout();
          }}
          loading={isLoggingOut}
        />
      </View>
    </ScrollView>
  );
}
