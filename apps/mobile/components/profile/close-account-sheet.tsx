import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, colors, fonts } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { closeAccount } from '@/lib/api/auth';
import { useSendOnce } from '@/lib/api/use-send-once';

/** Puts an end to the account of whoever holds the phone, once they have given its password. */
export function CloseAccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [isMissing, setMissing] = useState(false);
  const closing = useMutation({ mutationFn: closeAccount });
  const closeOnce = useSendOnce(closing.mutateAsync);

  function submit() {
    setMissing(!password);
    if (password) closeOnce(password);
  }

  return (
    <FormSheet
      visible
      title={t('profile.closing.question')}
      onClose={onClose}
      isBusy={closing.isPending}
      footer={
        <SheetFooter
          submitLabel={t('profile.closing.confirm')}
          onSubmit={submit}
          onCancel={onClose}
          saving={closing}
          destructive
        />
      }
    >
      <Text
        style={{
          fontSize: 14,
          lineHeight: 20,
          fontFamily: fonts.body,
          color: colors.ink[700],
          marginBottom: 14,
        }}
      >
        {t('profile.closing.text')}
      </Text>
      <FormField
        label={t('profile.closing.password')}
        required
        value={password}
        onChangeText={setPassword}
        error={isMissing ? t('profile.password.missing') : undefined}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
      />
    </FormSheet>
  );
}
