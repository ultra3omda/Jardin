import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, usePageHeader, useSectionTitle } from '@/components/ui/page-header';

/** A file opened by its address (reload, link) has the list behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * Stack for the Students section: the list (index) is the tab target, the
 * detail ([id]) pushes on top. Keeping them under one Stack means the parent
 * tab bar shows a single "Élèves" entry instead of one tab per file.
 */
export default function StudentsLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="index" options={{ title: useSectionTitle('students') }} />
      <Stack.Screen name="[id]" options={pageHeader(t('students.file'))} />
      <Stack.Screen name="new" options={pageHeader(t('students.new'))} />
      <Stack.Screen name="edit/[id]" options={pageHeader(t('students.edit'))} />
    </Stack>
  );
}
