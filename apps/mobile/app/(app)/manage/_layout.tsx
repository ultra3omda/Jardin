import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '@klasso/ui-mobile';
import { ToolGate } from '@/components/manage/tool-gate';
import { useAuthStore } from '@/lib/auth/store';
import { MANAGE_PAGES } from '@/lib/manage-hub';
import { useToolTexts } from '@/lib/use-tool-texts';

/**
 * The hub and its screens, out of the tab bar: reached from the first screen. A screen is
 * called in its header as it is in the hub, and opens to the roles it is made for.
 */
export default function ManageLayout() {
  const { t } = useTranslation();
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  const textsOf = useToolTexts();
  const header = {
    headerShown: true as const,
    headerTintColor: colors.ink[900],
    headerStyle: { backgroundColor: colors.surface },
    headerTitleStyle: { fontFamily: fonts.displayBold, color: colors.ink[900] },
  };
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper[50] },
      }}
      screenLayout={({ route, children }) => <ToolGate screen={route.name}>{children}</ToolGate>}
    >
      <Stack.Screen
        name="index"
        options={{ ...header, title: isDirection ? t('manage.title') : t('manage.myTools') }}
      />
      {MANAGE_PAGES.map((page) => (
        <Stack.Screen key={page} name={page} options={{ ...header, title: textsOf(page).title }} />
      ))}
    </Stack>
  );
}
