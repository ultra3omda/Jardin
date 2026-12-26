import { useRef, useState } from 'react';
import { chosenLanguage } from '@ecole-saas/shared';
import { View, type TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, FormField, haptic } from '@klasso/ui-mobile';
import { DemoAccounts } from '@/components/auth/demo-accounts';
import { EntryScreen } from '@/components/auth/entry-screen';
import { LoginTrouble, isTypedWrong, type LoginProblem } from '@/components/auth/login-trouble';
import { PasswordField } from '@/components/auth/password-field';
import { TenantPickerModal } from '@/components/auth/tenant-picker-modal';
import { LegalLinks } from '@/components/ui/legal-links';
import { Notice } from '@/components/ui/notice';
import { TextLink } from '@/components/ui/text-link';
import { login } from '@/lib/api/auth';
import { demoLogin, type DemoPersona } from '@/lib/api/demo-login';
import { interpretDemoError, interpretLoginError } from '@/lib/auth/login-flow';
import { openAfterLogin } from '@/lib/auth/return-path';
import { saveTenantSlug } from '@/lib/auth/secure-storage';
import { useAuthStore, type SessionEndReason } from '@/lib/auth/store';
import { currentLanguage } from '@/lib/i18n';
import { changeLanguage } from '@/lib/i18n/change-language';
import { usePushesLeft } from '@/lib/notifications/use-pushes-left';
import { useChosenSchool } from '@/lib/tenant/use-chosen-school';

const FORGOTTEN_PASSWORD = '/(auth)/forgot-password';

/** What to know of the session that has just ended. A logout says nothing: it was asked for. */
const ENDINGS = {
  expired: 'auth.sessionExpired',
  'password-changed': 'auth.passwordChanged',
  'account-deleted': 'auth.accountDeleted',
} as const satisfies Partial<Record<SessionEndReason, string>>;

function lastEnding() {
  const { endReason } = useAuthStore.getState();
  return endReason === null || endReason === 'logout' ? null : endReason;
}

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  /** Set by the session gate: the page that was asked for without a session. */
  const { next } = useLocalSearchParams<{ next?: string }>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordField = useRef<TextInput>(null);
  const [pending, setPending] = useState<'login' | DemoPersona | null>(null);
  const [ending, setEnding] = useState(lastEnding);
  const [problem, setProblem] = useState<LoginProblem | null>(null);
  // Multi-tenant: slugs to choose from when one email exists in several schools.
  const [tenantChoices, setTenantChoices] = useState<string[] | null>(null);
  const school = useChosenSchool();
  usePushesLeft();

  /** Says why nobody was let in; what was typed wrong is corrected where it was typed. */
  function refuse(reason: LoginProblem) {
    setProblem(reason);
    if (isTypedWrong(reason)) passwordField.current?.focus();
  }

  // Without a slug the API finds the establishment by itself, and asks which one when there are
  // several; the slug is then the one picked, or the one whose code was given on this device.
  async function handleLogin(tenantSlug = school.slug) {
    if (pending || !email.trim() || !password) return;
    setPending('login');
    setEnding(null);
    setProblem(null);
    try {
      const { user } = await login({
        email: email.trim(),
        password,
        ...(tenantSlug ? { tenantSlug } : {}),
      });
      if (tenantSlug) await saveTenantSlug(tenantSlug);
      const theirs = chosenLanguage(user);
      if (theirs && theirs !== currentLanguage()) await changeLanguage(theirs);
      setTenantChoices(null);
      haptic('success');
      openAfterLogin(next, user.role);
    } catch (error) {
      const result = interpretLoginError(error);
      setTenantChoices(result.type === 'tenant-required' ? result.slugs : null);
      if (result.type === 'failed') {
        const isRefusedThere = result.reason === 'invalidCredentials' && tenantSlug === school.slug;
        refuse(isRefusedThere && school.slug ? 'notInSchool' : result.reason);
      }
    } finally {
      setPending(null);
    }
  }

  async function handleDemo(persona: DemoPersona) {
    if (pending) return;
    setPending(persona);
    setEnding(null);
    setProblem(null);
    try {
      const { user } = await demoLogin(persona);
      haptic('success');
      openAfterLogin(next, user.role);
    } catch (error) {
      setProblem(interpretDemoError(error));
    } finally {
      setPending(null);
    }
  }

  async function handleChangeSchool() {
    await school.forget();
    router.replace('/(onboarding)/school-code');
  }

  /** For a person of another school, and for the team of Klasso, which belongs to none. */
  async function searchElsewhere() {
    await school.forget();
    await handleLogin(null);
  }

  return (
    <>
      <EntryScreen title={t('auth.welcome')} text={t('auth.subtitle')}>
        {ending ? <Notice tone="info" text={t(ENDINGS[ending])} /> : null}
        <LoginTrouble problem={problem} />

        <View>
          <FormField
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.emailPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
          />
          <PasswordField
            value={password}
            onChangeText={setPassword}
            inputRef={passwordField}
            onSubmit={() => void handleLogin()}
            error={
              isTypedWrong(problem)
                ? t(`auth.failures.${problem ?? 'invalidCredentials'}`, { school: school.name })
                : undefined
            }
          />
          {problem === 'notInSchool' ? (
            <TextLink label={t('auth.searchElsewhere')} onPress={() => void searchElsewhere()} />
          ) : null}
        </View>

        <Button
          label={t('auth.submit')}
          onPress={() => void handleLogin()}
          loading={pending === 'login'}
          disabled={!email.trim() || !password || pending !== null}
        />
        <TextLink label={t('auth.forgotPassword')} onPress={() => router.push(FORGOTTEN_PASSWORD)} />

        <DemoAccounts
          onChoose={(persona) => void handleDemo(persona)}
          opening={pending === 'login' ? null : pending}
          isDisabled={pending !== null}
        />

        <TextLink
          label={t(school.slug ? 'auth.otherSchoolCode' : 'auth.schoolCode')}
          onPress={() => void handleChangeSchool()}
        />
        <LegalLinks />
      </EntryScreen>

      <TenantPickerModal
        visible={tenantChoices !== null}
        slugs={tenantChoices ?? []}
        onSelect={(slug) => void handleLogin(slug)}
        onClose={() => setTenantChoices(null)}
        loading={pending === 'login'}
      />
    </>
  );
}
