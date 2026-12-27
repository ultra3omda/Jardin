import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, Notice, Text, haptic } from '@klasso/ui-mobile';
import { COLUMN } from '@/components/auth/login-hero';
import { LoginTrouble } from '@/components/auth/login-trouble';
import { FormScreen } from '@/components/ui/form-screen';
import { TextLink } from '@/components/ui/text-link';
import { requestPasswordLink } from '@/lib/api/auth';
import { interpretLoginError, type LoginFailure } from '@/lib/auth/login-flow';
import { useChosenSchool } from '@/lib/tenant/use-chosen-school';

const LOGIN_PAGE = '/(auth)/login';
/** Enough to tell an address from a name: the API checks the rest. */
const LOOKS_LIKE_AN_ADDRESS = /^\S+@\S+\.\S+$/;

/**
 * Asks for the e-mail that leads to a new password: the same form as on the site. The new
 * password itself is chosen on the page that the link of the e-mail opens.
 */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const school = useChosenSchool();
  const [email, setEmail] = useState('');
  const [isSending, setSending] = useState(false);
  const [isSent, setSent] = useState(false);
  const [isNotAnAddress, setNotAnAddress] = useState(false);
  const [trouble, setTrouble] = useState<LoginFailure | null>(null);
  const typed = email.trim();

  async function send() {
    if (isSending) return;
    setTrouble(null);
    const isAnAddress = LOOKS_LIKE_AN_ADDRESS.test(typed);
    setNotAnAddress(!isAnAddress);
    if (!isAnAddress) return;
    setSending(true);
    try {
      await requestPasswordLink(typed, school.slug);
      haptic('success');
      setSent(true);
    } catch (error) {
      const refusal = interpretLoginError(error);
      const reason = refusal.type === 'failed' ? refusal.reason : 'unavailable';
      // What the API does not read as an address is said under the field, like a wrong one.
      if (reason === 'invalidCredentials') setNotAnAddress(true);
      else setTrouble(reason);
    } finally {
      setSending(false);
    }
  }

  const backToLogin = (
    <TextLink label={t('auth.forgot.back')} onPress={() => router.replace(LOGIN_PAGE)} />
  );

  if (isSent) {
    return (
      <FormScreen contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[COLUMN, { gap: 16, padding: 24 }]}>
          {/* Says the same whether the address has an account or not: anybody can type one. */}
          <Notice role="positive" title={t('auth.forgot.sent')} accessibilityRole="alert">
            {t('auth.forgot.sentText')}
          </Notice>
          <Text tone="muted">{t('auth.forgot.nothing')}</Text>
          <Button label={t('auth.forgot.again')} variant="secondary" onPress={() => setSent(false)} />
          {backToLogin}
        </View>
      </FormScreen>
    );
  }
  return (
    <FormScreen contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[COLUMN, { gap: 16, padding: 24 }]}>
        <Text tone="muted">{t('auth.forgot.text')}</Text>
        <LoginTrouble problem={trouble} />
        <FormField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          error={isNotAnAddress ? t('auth.forgot.invalidEmail') : undefined}
          announcesError
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={() => void send()}
        />
        <Button label={t('auth.forgot.send')} onPress={() => void send()} loading={isSending} />
        {backToLogin}
      </View>
    </FormScreen>
  );
}
