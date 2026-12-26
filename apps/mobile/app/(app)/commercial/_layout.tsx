import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, usePageHeader, useSectionTitle } from '@/components/ui/page-header';

/** A school opened by its address (reload, link) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * The pages of a sales agent: the list of the schools (index) is what the tab opens, a new
 * school (new) and one of them ([id]) come over it. One tab, not one per page.
 */
export default function CommercialLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="index" options={{ title: useSectionTitle('commercial') }} />
      <Stack.Screen name="new" options={pageHeader(t('sales.new'))} />
      <Stack.Screen name="[id]" options={pageHeader(t('sales.one.title'))} />
    </Stack>
  );
}
