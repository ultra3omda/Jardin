import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ScreenGate } from '@/components/auth/screen-gate';
import { SECTION_PAGES, usePageHeader, useSectionTitle } from '@/components/ui/page-header';
import { useTakesRollCall } from '@/lib/school/roll-call';

/** A page opened by its address (reload, link) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * Stack for the Classes section: the list (index) is the tab target; the
 * roll-call (attendance/[id]) pushes on top. Keeps a single "Classes" tab.
 */
export default function ClassesLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  const rollCall = useTakesRollCall() ? t('rollCall.title') : t('rollCall.read.title');
  return (
    <Stack
      screenOptions={SECTION_PAGES}
      screenLayout={({ route, children }) => (
        <ScreenGate path={`classes/${route.name}`}>{children}</ScreenGate>
      )}
    >
      <Stack.Screen name="index" options={{ title: useSectionTitle('classes') }} />
      <Stack.Screen name="schedule" options={pageHeader(t('schedule.mine'))} />
      <Stack.Screen name="attendance/[id]" options={pageHeader(rollCall)} />
    </Stack>
  );
}
