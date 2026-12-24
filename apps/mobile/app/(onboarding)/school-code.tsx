import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, FormField, colors, fonts, radius } from '@klasso/ui-mobile';
import { LoginHero } from '@/components/auth/login-hero';
import { Notice } from '@/components/ui/notice';
import { TextLink } from '@/components/ui/text-link';
import { ApiError } from '@/lib/api/client';
import { getTenantBrand } from '@/lib/api/tenant';
import { saveTenantSlug } from '@/lib/auth/secure-storage';
import { useTenantStore } from '@/lib/tenant/store';

const DEMO_SCHOOLS = ['demo-ecole', 'demo-maternelle'] as const;
const LOGIN_PAGE = '/(auth)/login';
const NOT_FOUND = 404;

type Problem = 'errorNotFound' | 'errorNetwork';

/** The code a school gives to its families and teachers; the login then wears its colours. */
export default function SchoolCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [opening, setOpening] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const typed = code.trim().toLowerCase();

  async function openLoginOf(slug: string) {
    if (!slug || opening) return;
    setOpening(slug);
    setProblem(null);
    try {
      const { name, brand } = await getTenantBrand(slug);
      await saveTenantSlug(slug);
      useTenantStore.getState().setTenant(slug, name, brand);
      router.replace(LOGIN_PAGE);
    } catch (error) {
      const isUnknown = error instanceof ApiError && error.status === NOT_FOUND;
      setProblem(isUnknown ? 'errorNotFound' : 'errorNetwork');
    } finally {
      setOpening(null);
    }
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
            accessibilityRole="header"
            style={{
              fontSize: 20,
              fontFamily: fonts.displayBold,
              color: colors.ink[900],
              textAlign: 'center',
            }}
          >
            {t('onboarding.title')}
          </Text>
          <Text style={{ fontSize: 13, color: colors.ink[500], textAlign: 'center' }}>
            {t('onboarding.subtitle')}
          </Text>
          {problem ? <Notice tone="error" text={t(`onboarding.${problem}`)} /> : null}

          <FormField
            label={t('onboarding.code')}
            value={code}
            onChangeText={setCode}
            placeholder={t('onboarding.placeholder')}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void openLoginOf(typed)}
            editable={opening === null}
          />
          <Button
            label={t('onboarding.continue')}
            onPress={() => void openLoginOf(typed)}
            loading={opening !== null && opening === typed}
            disabled={!typed || opening !== null}
          />
          <TextLink
            label={t('onboarding.withoutCode')}
            onPress={() => router.replace(LOGIN_PAGE)}
          />
          <DemoSchools opening={opening} onChoose={(slug) => void openLoginOf(slug)} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DemoSchools(props: { opening: string | null; onChoose: (slug: string) => void }) {
  const { opening, onChoose } = props;
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: 8,
        marginTop: 10,
        padding: 16,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.paper[100],
      }}
    >
      <Text
        style={{
          marginBottom: 4,
          fontSize: 13,
          fontFamily: fonts.bodySemibold,
          color: colors.ink[500],
          textAlign: 'center',
        }}
      >
        {t('onboarding.demo')}
      </Text>
      {DEMO_SCHOOLS.map((slug) => (
        <Button
          key={slug}
          label={t(`onboarding.${slug}`)}
          variant="secondary"
          onPress={() => onChoose(slug)}
          loading={opening === slug}
          disabled={opening !== null}
        />
      ))}
    </View>
  );
}
