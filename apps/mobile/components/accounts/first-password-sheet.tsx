import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormSheet, colors, radius } from '@klasso/ui-mobile';
import type { StaffMutationResult } from '@/lib/api/staff';

interface FirstPasswordSheetProps {
  account: StaffMutationResult;
  onClose: () => void;
}

/** The password of an account that was just opened: it is shown this once. */
export function FirstPasswordSheet({ account, onClose }: FirstPasswordSheetProps) {
  const { t } = useTranslation();
  const { firstName, lastName, email, tempPassword } = account;
  return (
    <FormSheet
      visible
      title={t('accounts.created')}
      onClose={onClose}
      footer={<Button label={t('accounts.passwordNoted')} onPress={onClose} />}
    >
      <Text style={{ fontSize: 14, color: colors.ink[700], marginBottom: 12 }}>
        {t('accounts.canSignIn', { name: `${firstName} ${lastName}`, email })}
      </Text>
      {tempPassword ? (
        <View
          style={{
            backgroundColor: colors.ambre[50],
            borderWidth: 1,
            borderColor: colors.ambre[100],
            borderRadius: radius.md,
            padding: 14,
          }}
        >
          <Text style={{ fontSize: 12, color: colors.ink[500], marginBottom: 4 }}>
            {t('accounts.password')}
          </Text>
          <Text selectable style={{ fontSize: 18, fontWeight: '700', color: colors.ambre[700] }}>
            {tempPassword}
          </Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
            {t('accounts.passwordOnce')}
          </Text>
        </View>
      ) : null}
    </FormSheet>
  );
}
