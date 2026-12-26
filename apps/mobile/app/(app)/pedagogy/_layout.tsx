import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ScreenGate } from '@/components/auth/screen-gate';
import { SECTION_PAGES, usePageHeader, useSectionTitle } from '@/components/ui/page-header';

/** A page opened by its address (reload, notification) has the first one behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * Stack for the Pedagogy section: the role dashboard (index) is the tab target;
 * evaluation management screens push on top. Keeps a single "Pédagogie" tab.
 */
export default function PedagogyLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  return (
    <Stack
      screenOptions={SECTION_PAGES}
      screenLayout={({ route, children }) => (
        <ScreenGate path={`pedagogy/${route.name}`}>{children}</ScreenGate>
      )}
    >
      <Stack.Screen name="index" options={{ title: useSectionTitle('pedagogy') }} />
      <Stack.Screen name="evaluations/index" options={pageHeader(t('evaluations.title'))} />
      <Stack.Screen name="evaluations/new" options={pageHeader(t('evaluations.new'))} />
      <Stack.Screen name="evaluations/[id]" options={pageHeader(t('marks.entry'))} />
      <Stack.Screen name="homework/index" options={pageHeader(t('homework.title'))} />
      <Stack.Screen name="homework/new" options={pageHeader(t('homework.new'))} />
      <Stack.Screen name="homework/[id]" options={pageHeader(t('homework.follow'))} />
    </Stack>
  );
}
