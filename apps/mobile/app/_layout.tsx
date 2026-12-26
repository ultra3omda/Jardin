import '../global.css';
import '../lib/i18n'; // initialise i18next au démarrage
import '../lib/i18n/typeset';
import { useEffect, useMemo } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { ArabicFacesProvider, ThemeProvider, ToastProvider } from '@klasso/ui-mobile';
import { SECTION_PAGES } from '@/components/ui/page-header';
import { PageDirection } from '@/components/ui/page-direction';
import { TranslatedUi } from '@/components/ui/translated-ui';
import { useArabicFonts } from '@/lib/arabic-fonts';
import { useBottomBar } from '@/lib/bottom-bar';
import { hideLaunchScreen } from '@/lib/launch-screen';
import { useTenantStore } from '@/lib/tenant/store';
import { themeOf } from '@/lib/tenant/theme';
import { queryClient } from '@/lib/query-client';

export { AppCrash as ErrorBoundary } from '@/components/ui/app-crash';

// Keep the splash up until the brand fonts are ready (or fail) so headings
// never flash in the fallback face first.
SplashScreen.preventAutoHideAsync().catch(() => {
  /* no-op: splash may already be hidden */
});

export default function RootLayout() {
  // The faces of the app — Fraunces (display) + Public Sans (body). The keys
  // here are the family names referenced by the `fonts` design token. The Arabic
  // faces are not here: only an app in Arabic fetches them, see `useArabicFonts`.
  const [fontsLoaded, fontError] = useFonts({
    'Fraunces-SemiBold': require('../assets/fonts/Fraunces-SemiBold.ttf'),
    'Fraunces-Bold': require('../assets/fonts/Fraunces-Bold.ttf'),
    'PublicSans-Regular': require('../assets/fonts/PublicSans-Regular.ttf'),
    'PublicSans-Medium': require('../assets/fonts/PublicSans-Medium.ttf'),
    'PublicSans-SemiBold': require('../assets/fonts/PublicSans-SemiBold.ttf'),
    'PublicSans-Bold': require('../assets/fonts/PublicSans-Bold.ttf'),
  });

  // Asked for at the same time, above the gate: a page in Arabic changes face as little as possible.
  const arabicFonts = useArabicFonts();
  // Open once fonts resolve — OR on error, so a font failure can never strand
  // the app on the splash (text just falls back to system).
  const canOpen = (fontsLoaded || fontError !== null) && !arabicFonts.areAwaited;

  useEffect(() => {
    if (canOpen) hideLaunchScreen();
  }, [canOpen]);

  if (!canOpen) {
    return null; // splash stays visible
  }

  return (
    // SafeAreaProvider exposes device insets (notch / Dynamic Island / home
    // indicator) so screens can avoid being clipped — see the per-group layouts.
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ArabicFacesProvider value={arabicFonts.areThere}>
          <ThemedApp />
        </ArabicFacesProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/**
 * Applies the connected establishment's brand colour (white-label) on top of
 * the colours of Klasso. Reads the tenant store reactively so the accent
 * updates as soon as a school is selected; falls back to Klasso pre-auth or
 * when the tenant has no custom brand.
 */
function ThemedApp() {
  const brand = useTenantStore((s) => s.brand);
  const theme = useMemo(() => themeOf(brand), [brand]);
  // The one toast of the app comes up above the bar of the tabs, where there is one.
  const bottomBar = useBottomBar((bar) => bar.height);
  return (
    <ThemeProvider value={theme}>
      <TranslatedUi>
        <PageDirection>
          <ToastProvider bottomOffset={bottomBar}>
            <Stack screenOptions={SECTION_PAGES} />
          </ToastProvider>
        </PageDirection>
      </TranslatedUi>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
