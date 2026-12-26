import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SECTION_PAGES, usePageHeader } from '@/components/ui/page-header';

/** The screens before the sign-in. The one that comes over the sign-in has the bar that leads back. */
export default function AuthLayout() {
  const { t } = useTranslation();
  const pageHeader = usePageHeader();
  return (
    <Stack screenOptions={SECTION_PAGES}>
      <Stack.Screen name="forgot-password" options={pageHeader(t('auth.forgot.title'))} />
    </Stack>
  );
}
