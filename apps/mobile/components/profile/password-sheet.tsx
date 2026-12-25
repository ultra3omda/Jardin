import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, colors, fonts } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { TextLink } from '@/components/ui/text-link';
import { NEW_PASSWORD_MIN, usePasswordForm } from './use-password-form';

/** Chooses a new password. The current one is asked again: the phone may be in other hands. */
export function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { typed, problems, saving, change, save } = usePasswordForm();
  const [isReadable, setReadable] = useState(false);
  const field = {
    required: true,
    secureTextEntry: !isReadable,
    autoCapitalize: 'none',
    autoCorrect: false,
  } as const;
  return (
    <FormSheet
      visible
      title={t('profile.password.change')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t('profile.password.change')}
          onSubmit={save}
          onCancel={onClose}
          saving={saving}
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
        {t('profile.password.text')}
      </Text>
      <FormField
        label={t('profile.password.current')}
        value={typed.current}
        onChangeText={(current) => change({ current })}
        error={problems.current}
        autoComplete="current-password"
        {...field}
      />
      <FormField
        label={t('profile.password.new')}
        value={typed.chosen}
        onChangeText={(chosen) => change({ chosen })}
        error={problems.chosen}
        hint={t('profile.password.hint', { min: NEW_PASSWORD_MIN })}
        autoComplete="new-password"
        {...field}
      />
      <FormField
        label={t('profile.password.again')}
        value={typed.again}
        onChangeText={(again) => change({ again })}
        error={problems.again}
        autoComplete="new-password"
        {...field}
      />
      <TextLink
        label={t(isReadable ? 'profile.password.hide' : 'profile.password.show')}
        onPress={() => setReadable(!isReadable)}
      />
    </FormSheet>
  );
}
