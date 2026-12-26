import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, usePageHeader, useSectionTitle } from '@/components/ui/page-header';

/** A conversation opened by its address (reload, notification) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/** Stack for Messaging: conversation list (index) + thread ([id]) + announcements. */
export default function MessagesLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="index" options={{ title: useSectionTitle('messages') }} />
      <Stack.Screen name="[id]" options={pageHeader(t('conversations.untitled'))} />
      <Stack.Screen name="new" options={pageHeader(t('conversations.new'))} />
      <Stack.Screen name="announcements" options={pageHeader(t('announcements.title'))} />
    </Stack>
  );
}
