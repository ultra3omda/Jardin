import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, View, type ImageSourcePropType } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import { Text, semantic, useDelayedFlag, useTheme } from '@klasso/ui-mobile';
import { needsOnboarding } from '@/lib/auth/onboarding-gate';
import { restoreSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import { useSessionKeeper } from '@/lib/auth/use-session-keeper';
import { useWelcomeSeen } from '@/lib/use-welcome-seen';
import { OfflineScreen } from './offline-screen';

/** The logo of the launch screen of the phone (app.json), as wide as there: one takes over from the other. */
const LOGO: ImageSourcePropType = require('../../assets/splash.png');
const LOGO_SIDE = 120;
/** Most sessions open within a second: until then nothing turns (pages/navigation.md). */
const QUIET_MS = 1_000;
/** After this delay the waiting screen says what it is waiting for. */
const SLOW_START_MS = 4_000;

type SessionStatus = 'restoring' | 'unreachable' | 'signed-out' | 'onboarding' | 'ready';

function useSessionStatus(): SessionStatus {
  return useAuthStore(({ user, tenant, isHydrated, isUnreachable }) => {
    if (user) return needsOnboarding(user, tenant) ? 'onboarding' : 'ready';
    if (isUnreachable) return 'unreachable';
    return isHydrated ? 'signed-out' : 'restoring';
  });
}

/**
 * Guards a group of pages. Any address can be opened directly (reload in the
 * browser, link, notification), so each group restores the stored session
 * itself, and shows its pages only to someone who is logged in.
 *
 * `allow` is the state the pages are made for: 'ready' for the app,
 * 'onboarding' for the set-up of a new school. In any other state the person is
 * sent where they belong; without `allow`, always.
 */
export function SessionGate({
  allow,
  children,
}: {
  allow?: 'ready' | 'onboarding';
  children?: ReactNode;
}) {
  const status = useSessionStatus();
  useSessionKeeper();

  useEffect(() => {
    if (status === 'restoring') void restoreSession();
  }, [status]);

  if (status === allow) return <>{children}</>;
  switch (status) {
    case 'restoring':
      return <WaitingScreen />;
    case 'unreachable':
      return <OfflineScreen />;
    case 'signed-out':
      return <RedirectToLogin />;
    case 'onboarding':
      return <Redirect href="/(onboarding)/setup" />;
    case 'ready':
      return <Redirect href="/(app)/dashboard" />;
  }
}

/** Remembers the page that was asked for, except when somebody left: another may come next. */
function RedirectToLogin() {
  const pathname = usePathname();
  const endReason = useAuthStore((s) => s.endReason);
  const hasLeft = endReason !== null && endReason !== 'expired';
  // The app was opened, nobody was signed in before: maybe for the first time on this phone.
  if (pathname === '/' && endReason === null) return <FirstPage />;
  if (hasLeft || pathname === '/') return <Redirect href="/(auth)/login" />;
  return <Redirect href={{ pathname: '/(auth)/login', params: { next: pathname } }} />;
}

/** The first steps the first time the app is opened on a phone, the login every other time. */
function FirstPage() {
  const isWelcomeSeen = useWelcomeSeen();
  if (isWelcomeSeen === undefined) return <WaitingScreen />;
  return <Redirect href={isWelcomeSeen ? '/(auth)/login' : '/(auth)/welcome'} />;
}

/**
 * Before the app opens: the paper and the logo of the launch screen, which do not move when one
 * gives way to the other. What says that it is long comes below, and leaves the logo in the middle.
 */
function WaitingScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const isLong = useDelayedFlag(true, { delayMs: QUIET_MS });
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_START_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: semantic.page,
      }}
    >
      <Image
        source={LOGO}
        accessibilityRole="image"
        accessibilityLabel={t('shell.opening')}
        style={{ width: LOGO_SIDE, height: LOGO_SIDE }}
      />
      <View
        style={{
          position: 'absolute',
          top: '50%',
          start: 24,
          end: 24,
          marginTop: LOGO_SIDE / 2 + 24,
          alignItems: 'center',
          gap: 16,
        }}
      >
        {isLong ? <ActivityIndicator color={theme.primary} /> : null}
        {isSlow ? (
          <Text tone="muted" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
            {t('shell.slowOpening')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
