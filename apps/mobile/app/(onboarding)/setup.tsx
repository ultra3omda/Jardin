import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  EmptyState,
  FormField,
  ScreenHeader,
  haptic,
  semantic,
} from '@klasso/ui-mobile';
import { COLUMN } from '@/components/auth/login-hero';
import { SessionGate } from '@/components/auth/session-gate';
import { ColourChoice } from '@/components/onboarding/colour-choice';
import { ColourPreview } from '@/components/onboarding/colour-preview';
import { FormScreen } from '@/components/ui/form-screen';
import { Notice } from '@/components/ui/notice';
import { TextLink } from '@/components/ui/text-link';
import { logout } from '@/lib/api/auth';
import { completeOnboarding } from '@/lib/api/onboarding';
import { useAuthStore } from '@/lib/auth/store';
import { SPOTS } from '@/lib/illustrations';
import { useTopEdge } from '@/lib/phone-edges';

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
  const top = useTopEdge();
  const patchTenant = useAuthStore((s) => s.patchTenant);

  /** The school as it was saved: said first, opened when the person asks. */
  const [saved, setSaved] = useState<SchoolIdentity | null>(null);

  const opening = useMutation({
    mutationFn: (school: SchoolIdentity) => completeOnboarding(school),
    onSuccess: (_, school) => {
      haptic('success');
      setSaved(school);
    },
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
      <View style={[COLUMN, { gap: 16, padding: 24, paddingTop: top + 24 }]}>
        <ScreenHeader title={t('setup.title')} help={t('setup.intro')} />
        <View>
          <FormField
            label={t('setup.name')}
            required
            value={name}
            onChangeText={setName}
            error={isNameMissing ? t('setup.nameTooShort') : undefined}
          />
        </View>
        <ColourChoice value={colour} onChange={setColour} />
        <ColourPreview colour={colour} />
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
        backgroundColor: semantic.page,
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
