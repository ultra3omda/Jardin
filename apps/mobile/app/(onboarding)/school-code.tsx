import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, Notice, Text, semantic } from '@klasso/ui-mobile';
import { EntryScreen } from '@/components/auth/entry-screen';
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
    <EntryScreen title={t('onboarding.title')} text={t('onboarding.subtitle')}>
      {problem === 'errorNetwork' ? (
        <Notice role="negative" accessibilityRole="alert">
          {t('onboarding.errorNetwork')}
        </Notice>
      ) : null}
      <View>
        <FormField
          label={t('onboarding.code')}
          value={code}
          onChangeText={setCode}
          placeholder={t('onboarding.placeholder')}
          // A code that no school has is corrected where it was typed.
          error={problem === 'errorNotFound' ? t('onboarding.errorNotFound') : undefined}
          announcesError
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => void openLoginOf(typed)}
          editable={opening === null}
        />
      </View>
      <Button
        label={t('onboarding.continue')}
        onPress={() => void openLoginOf(typed)}
        loading={opening !== null && opening === typed}
        disabled={!typed || opening !== null}
      />
      <TextLink label={t('onboarding.withoutCode')} onPress={() => router.replace(LOGIN_PAGE)} />
      <DemoSchools opening={opening} onChoose={(slug) => void openLoginOf(slug)} />
    </EntryScreen>
  );
}

/** The two schools of the demonstration, apart from the code under a hairline. */
function DemoSchools(props: { opening: string | null; onChoose: (slug: string) => void }) {
  const { opening, onChoose } = props;
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: 8,
        marginTop: 8,
        paddingTop: 24,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
      }}
    >
      <Text variant="cardTitle" accessibilityRole="header" style={{ marginBottom: 8 }}>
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
