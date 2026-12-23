import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, FormField, colors, fonts } from '@klasso/ui-mobile';
import { DemoAccounts } from '@/components/auth/demo-accounts';
import { LoginHero } from '@/components/auth/login-hero';
import { TenantPickerModal } from '@/components/auth/tenant-picker-modal';
import { LegalLinks } from '@/components/ui/legal-links';
import { Notice } from '@/components/ui/notice';
import { TextLink } from '@/components/ui/text-link';
import { login } from '@/lib/api/auth';
import { demoLogin, type DemoPersona } from '@/lib/api/demo-login';
import { interpretDemoError, interpretLoginError, type LoginFailure } from '@/lib/auth/login-flow';
import { pathAfterLogin } from '@/lib/auth/return-path';
import { saveTenantSlug } from '@/lib/auth/secure-storage';
import { useAuthStore } from '@/lib/auth/store';
import { useChosenSchool } from '@/lib/tenant/use-chosen-school';
import { siteUrl } from '@/lib/web-site';

/** What the screen has to explain: a session that ended by itself, or a failed attempt. */
type Problem = 'sessionExpired' | 'notInSchool' | LoginFailure;

export default function LoginScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  /** Set by the session gate: the page that was asked for without a session. */
  const { next } = useLocalSearchParams<{ next?: string }>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<'login' | DemoPersona | null>(null);
  const [problem, setProblem] = useState<Problem | null>(() =>
    useAuthStore.getState().endReason === 'expired' ? 'sessionExpired' : null,
  );
  // Multi-tenant: slugs to choose from when one email exists in several schools.
  const [tenantChoices, setTenantChoices] = useState<string[] | null>(null);
  const school = useChosenSchool();

  // Without a slug the API finds the establishment by itself, and asks which one when there are
  // several; the slug is then the one picked, or the one whose code was given on this device.
  async function handleLogin(tenantSlug = school.slug) {
    if (pending || !email.trim() || !password) return;
    setPending('login');
    setProblem(null);
    try {
      const { user } = await login({
        email: email.trim(),
        password,
        ...(tenantSlug ? { tenantSlug } : {}),
      });
      if (tenantSlug) await saveTenantSlug(tenantSlug);
      setTenantChoices(null);
      router.replace(pathAfterLogin(next, user.role));
    } catch (error) {
      const result = interpretLoginError(error);
      setTenantChoices(result.type === 'tenant-required' ? result.slugs : null);
      if (result.type === 'failed') {
        const isRefusedThere = result.reason === 'invalidCredentials' && tenantSlug === school.slug;
        setProblem(isRefusedThere && school.slug ? 'notInSchool' : result.reason);
      }
    } finally {
      setPending(null);
    }
  }

  async function handleDemo(persona: DemoPersona) {
    if (pending) return;
    setPending(persona);
    setProblem(null);
    try {
      const { user } = await demoLogin(persona);
      router.replace(pathAfterLogin(next, user.role));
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
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <LoginHero />

        <View style={{ padding: 24, gap: 14 }}>
          <Text
            style={{
              fontSize: 20,
              fontFamily: fonts.displayBold,
              color: colors.ink[900],
              textAlign: 'center',
            }}
          >
            {t('auth.welcome')}
          </Text>
          <Text style={{ fontSize: 13, color: colors.ink[500], textAlign: 'center' }}>
            {t('auth.subtitle')}
          </Text>

          {problem === 'sessionExpired' ? (
            <Notice tone="info" text={t('auth.sessionExpired')} />
          ) : null}
          {problem && problem !== 'sessionExpired' ? (
            <Notice tone="error" text={t(`auth.failures.${problem}`, { school: school.name })} />
          ) : null}
          {problem === 'notInSchool' ? (
            <TextLink label={t('auth.searchElsewhere')} onPress={() => void searchElsewhere()} />
          ) : null}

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
            <FormField
              label={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={() => void handleLogin()}
            />
          </View>

          <Button
            label={t('auth.submit')}
            onPress={() => void handleLogin()}
            loading={pending === 'login'}
            disabled={!email.trim() || !password || pending !== null}
          />
          <TextLink
            label={t('auth.forgotPassword')}
            onPress={() => void Linking.openURL(siteUrl('/forgot-password', i18n.language))}
          />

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
        </View>
      </ScrollView>

      <TenantPickerModal
        visible={tenantChoices !== null}
        slugs={tenantChoices ?? []}
        onSelect={(slug) => void handleLogin(slug)}
        onClose={() => setTenantChoices(null)}
        loading={pending === 'login'}
      />
    </KeyboardAvoidingView>
  );
}
