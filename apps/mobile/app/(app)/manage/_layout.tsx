import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ToolGate } from '@/components/manage/tool-gate';
import { SECTION_PAGES, usePageHeader, useTabOrPageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/store';
import { MANAGE_PAGES } from '@/lib/manage-hub';

/** A screen opened by its address (reload, notification) has the hub behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * The hub and its screens: the tab « Plus » of the direction and of the teachers, reached from the
 * first screen by the rest of the team. A screen is called in its header as it is in the hub, and
 * opens to the roles it is made for.
 */
export default function ManageLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  // « Plus » for the direction and the teachers, whose tab it is; a page over the first screen
  // for the rest of the team.
  const hub = useTabOrPageHeader('manage', isDirection ? t('manage.title') : t('manage.myTools'));
  return (
    <Stack
      screenOptions={SECTION_PAGES}
      screenLayout={({ route, children }) => <ToolGate screen={route.name}>{children}</ToolGate>}
    >
      <Stack.Screen name="index" options={hub} />
      {MANAGE_PAGES.map((page) => (
        <Stack.Screen
          key={page}
          name={page}
          options={pageHeader(t(`manage.entries.${page}.title`))}
        />
      ))}
    </Stack>
  );
}
