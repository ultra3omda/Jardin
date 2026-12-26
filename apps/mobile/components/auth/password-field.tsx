import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInput } from 'react-native';

import { FormField, Icon, Tap } from '@klasso/ui-mobile';

interface PasswordFieldProps {
  value: string;
  onChangeText: (password: string) => void;
  /** Why it was refused, said under the field. */
  error?: string;
  onSubmit: () => void;
  inputRef?: Ref<TextInput>;
}

/** The password of the sign-in, hidden until the eye inside the field is pressed. */
export function PasswordField({ value, onChangeText, error, onSubmit, inputRef }: PasswordFieldProps) {
  const { t } = useTranslation();
  const [isReadable, setReadable] = useState(false);
  return (
    <FormField
      label={t('auth.password')}
      value={value}
      onChangeText={onChangeText}
      error={error}
      announcesError
      inputRef={inputRef}
      secureTextEntry={!isReadable}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="current-password"
      onSubmitEditing={onSubmit}
      trailing={
        <Tap
          onPress={() => setReadable(!isReadable)}
          accessibilityLabel={t(isReadable ? 'auth.hidePassword' : 'auth.showPassword')}
          tint="none"
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={isReadable ? 'eye-off' : 'eye'} tone="muted" />
        </Tap>
      }
    />
  );
}
