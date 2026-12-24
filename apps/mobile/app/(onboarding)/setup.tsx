import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  Button,
  FormField,
  ZelligePattern,
  buildTheme,
  colors,
  fonts,
  useTheme,
} from '@klasso/ui-mobile';
import { SessionGate } from '@/components/auth/session-gate';
import { ColourChoice } from '@/components/onboarding/colour-choice';
import { FormScreen } from '@/components/ui/form-screen';
import { Notice } from '@/components/ui/notice';
import { TextLink } from '@/components/ui/text-link';
import { logout } from '@/lib/api/auth';
import { completeOnboarding } from '@/lib/api/onboarding';
import { useAuthStore } from '@/lib/auth/store';

const SHORTEST_NAME = 2;

interface SchoolIdentity {
  name: string;
  brand?: { primaryColor: string };
}

/** What a director settles before anything else (ADR 0016): the name of the school, and its colour. */
export default function OnboardingSetupScreen() {
  return (
    <SessionGate allow="onboarding">
      <SetupForm />
    </SessionGate>
  );
}

function SetupForm() {
  const { t } = useTranslation();
  const [name, setName] = useState(useAuthStore((s) => s.tenant?.name) ?? '');
  const [colour, setColour] = useState<string | null>(null);
  const [isNameMissing, setNameMissing] = useState(false);
  const patchTenant = useAuthStore((s) => s.patchTenant);

  const opening = useMutation({
    mutationFn: (school: SchoolIdentity) => completeOnboarding(school),
    // SessionGate opens the app as soon as the school is set up.
    onSuccess: (_, school) =>
      patchTenant({ ...school, onboardingCompleted: true, status: 'ACTIVE' }),
  });

  function submit() {
    const typed = name.trim();
    const isTooShort = typed.length < SHORTEST_NAME;
    setNameMissing(isTooShort);
    if (isTooShort) return;
    opening.mutate({ name: typed, ...(colour ? { brand: { primaryColor: colour } } : {}) });
  }

  return (
    <FormScreen contentContainerStyle={{ flexGrow: 1 }}>
      <SetupHeader colour={colour} />
      <View style={{ padding: 24, gap: 16 }}>
        <Text
          style={{
            fontSize: 15,
            lineHeight: 22,
            fontFamily: fonts.body,
            color: colors.ink[700],
          }}
        >
          {t('setup.intro')}
        </Text>
        <FormField
          label={t('setup.name')}
          required
          value={name}
          onChangeText={setName}
          error={isNameMissing ? t('setup.nameTooShort') : undefined}
        />
        <ColourChoice value={colour} onChange={setColour} />
        {opening.error ? <Notice tone="error" text={opening.error.message} /> : null}
        <Button label={t('setup.submit')} onPress={submit} loading={opening.isPending} />
        <TextLink label={t('shell.signOut')} onPress={() => void logout()} />
      </View>
    </FormScreen>
  );
}

/** Wears the colour being chosen, as every screen of the school will. */
function SetupHeader({ colour }: { colour: string | null }) {
  const { t } = useTranslation();
  const current = useTheme();
  const { primaryDark } = colour ? buildTheme(colour) : current;
  return (
    <View
      style={{
        backgroundColor: primaryDark,
        padding: 24,
        paddingTop: 64,
        paddingBottom: 40,
        overflow: 'hidden',
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
      }}
    >
      <ZelligePattern color={colors.gold[100]} opacity={0.12} />
      <Text
        accessibilityRole="header"
        style={{ color: colors.white, fontSize: 25, fontFamily: fonts.displayBold }}
      >
        {t('setup.title')}
      </Text>
    </View>
  );
}
