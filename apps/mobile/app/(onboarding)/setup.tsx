import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  Button,
  EmptyState,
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
import { SPOTS } from '@/lib/illustrations';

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

  /** The school as it was saved: said first, opened when the person asks. */
  const [saved, setSaved] = useState<SchoolIdentity | null>(null);

  const opening = useMutation({
    mutationFn: (school: SchoolIdentity) => completeOnboarding(school),
    onSuccess: (_, school) => setSaved(school),
  });

  function submit() {
    const typed = name.trim();
    const isTooShort = typed.length < SHORTEST_NAME;
    setNameMissing(isTooShort);
    if (isTooShort) return;
    opening.mutate({ name: typed, ...(colour ? { brand: { primaryColor: colour } } : {}) });
  }

  if (saved) {
    return (
      <SchoolReady
        // SessionGate opens the app as soon as the school is set up.
        onOpen={() => patchTenant({ ...saved, onboardingCompleted: true, status: 'ACTIVE' })}
      />
    );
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

/** The school is saved: said with its picture, before the app opens on an empty home page. */
function SchoolReady({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        backgroundColor: colors.paper[50],
      }}
    >
      <View accessibilityLiveRegion="polite">
        <EmptyState
          picture={SPOTS['ecole-prete']}
          title={t('setup.readyTitle')}
          description={t('setup.readyText')}
        />
      </View>
      <Button label={t('setup.open')} onPress={onOpen} />
    </View>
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
