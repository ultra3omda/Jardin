import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ToolGate } from '@/components/manage/tool-gate';
import { SECTION_PAGES, pageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/store';
import { MANAGE_PAGES } from '@/lib/manage-hub';
import { useToolTexts } from '@/lib/use-tool-texts';

/** A screen opened by its address (reload, notification) has the hub behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * The hub and its screens, out of the tab bar: reached from the first screen. A screen is
 * called in its header as it is in the hub, and opens to the roles it is made for.
 */
export default function ManageLayout() {
  const { t } = useTranslation();
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  const textsOf = useToolTexts();
  return (
    <Stack
      screenOptions={SECTION_PAGES}
      screenLayout={({ route, children }) => <ToolGate screen={route.name}>{children}</ToolGate>}
    >
      <Stack.Screen
        name="index"
        options={pageHeader(isDirection ? t('manage.title') : t('manage.myTools'))}
      />
      {MANAGE_PAGES.map((page) => (
        <Stack.Screen key={page} name={page} options={pageHeader(textsOf(page).title)} />
      ))}
    </Stack>
  );
}
