import { useTranslation } from 'react-i18next';

import { ScreenHeader, Text } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { hasTabFor } from '@/lib/tabs';

/**
 * The head of the hub. It is the tab « Plus » of the direction and of the teachers: its title is
 * written in the page. The rest of the team opens it from the first screen, under a bar that
 * already names it.
 */
export function HubHead() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const isDirection = role === 'SCHOOL_ADMIN';
  const intro = isDirection ? t('manage.intro') : t('manage.myToolsIntro');
  if (role && hasTabFor(role, 'manage')) {
    return (
      <ScreenHeader title={isDirection ? t('manage.title') : t('manage.myTools')} help={intro} />
    );
  }
  return (
    <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
      {intro}
    </Text>
  );
}
