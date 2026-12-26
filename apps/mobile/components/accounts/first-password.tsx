import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';
import type { StaffMutationResult } from '@/lib/api/staff';

/** The password of an account that was just opened: it is shown this once. */
export function FirstPassword({ account }: { account: StaffMutationResult }) {
  const { t } = useTranslation();
  const { firstName, lastName, email, tempPassword } = account;
  return (
    <>
      <Text style={{ marginBottom: 16 }}>
        {t('accounts.canSignIn', { name: `${firstName} ${lastName}`, email })}
      </Text>
      {tempPassword ? (
        <View
          style={{
            gap: 4,
            padding: 16,
            borderRadius: RADIUS_PX.control,
            backgroundColor: semantic.sunken,
          }}
        >
          <Text variant="hint" tone="muted">
            {t('accounts.password')}
          </Text>
          {/* Read from left to right in Arabic too: a password is typed as it is written. */}
          <Text variant="section" selectable style={{ writingDirection: 'ltr' }}>
            {tempPassword}
          </Text>
          <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
            {t('accounts.passwordOnce')}
          </Text>
        </View>
      ) : null}
    </>
  );
}
