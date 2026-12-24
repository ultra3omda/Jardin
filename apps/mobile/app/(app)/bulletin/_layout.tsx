import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, pageHeader } from '@/components/ui/page-header';

/** Bulletin detail lives in its own Stack so it never registers as a tab. */
export default function BulletinLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="[id]" options={pageHeader(t('marks.title'))} />
    </Stack>
  );
}
