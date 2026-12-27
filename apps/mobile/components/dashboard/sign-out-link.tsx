import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog, Icon, Tap, Text } from '@klasso/ui-mobile';
import { logout } from '@/lib/api/auth';

/**
 * The way out, at the top of the first screen of the staff: a kitchen or an infirmary shares
 * its device (pages/accueil-enseignant.md). It asks first, as the profile does.
 */
export function SignOutLink() {
  const { t } = useTranslation();
  const [isAsking, setAsking] = useState(false);
  const [isLeaving, setLeaving] = useState(false);

  // No navigation here: the gate of the session opens the login once it is closed.
  async function leave() {
    setLeaving(true);
    await logout();
  }

  return (
    <>
      <Tap
        onPress={() => setAsking(true)}
        accessibilityLabel={t('shell.signOut')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 }}
      >
        <Icon name="logout" tone="action" />
        <Text variant="hintStrong" tone="action">
          {t('shell.signOut')}
        </Text>
      </Tap>
      <ConfirmDialog
        visible={isAsking}
        title={t('profile.signOutTitle')}
        message={t('profile.signOutQuestion')}
        confirmLabel={t('shell.signOut')}
        destructive
        loading={isLeaving}
        onConfirm={() => void leave()}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
