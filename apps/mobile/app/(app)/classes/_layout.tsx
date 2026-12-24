import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, pageHeader, useSectionTitle } from '@/components/ui/page-header';

/** A page opened by its address (reload, link) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * Stack for the Classes section: the list (index) is the tab target; the
 * roll-call (attendance/[id]) pushes on top. Keeps a single "Classes" tab.
 */
export default function ClassesLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="index" options={{ title: useSectionTitle('classes') }} />
      <Stack.Screen name="schedule" options={pageHeader(t('schedule.mine'))} />
      <Stack.Screen name="attendance/[id]" options={pageHeader(t('rollCall.title'))} />
    </Stack>
  );
}
