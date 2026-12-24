import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { isHexColor, type TenantBrand } from '@ecole-saas/shared';
import { Button, FormField, colors, radius } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { NotDone } from '@/components/ui/not-done';
import { useChangeBranding } from '@/lib/api/branding';
import { SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import { SchoolLogo } from './school-logo';

/** `primaryHover` is not offered: nothing is painted with it. */
const COLOURS = [
  { field: 'primaryColor', label: 'Couleur principale', hint: 'Les boutons et les liens.' },
  {
    field: 'secondaryColor',
    label: 'Couleur secondaire',
    hint: 'Les boutons et les étiquettes moins importants, sur le site web.',
  },
  {
    field: 'emailHeaderColor',
    label: 'En-tête des e-mails',
    hint: 'Le bandeau en haut des e-mails de votre école.',
  },
] as const satisfies readonly { field: keyof TenantBrand; label: string; hint: string }[];

const COLOUR_LENGTH = '#RRGGBB'.length;
const NOT_A_COLOUR = 'Écrivez un # suivi de six chiffres ou lettres de A à F, par exemple #0B7A75.';

function changesOf(stored: TenantBrand, look: TenantBrand): Partial<TenantBrand> {
  const fields = Object.keys(look) as (keyof TenantBrand)[];
  return Object.fromEntries(
    fields.filter((field) => look[field] !== stored[field]).map((field) => [field, look[field]]),
  );
}

/** The logo and the colours of the school. What is saved applies at once, for everybody. */
export function SchoolLookForm({ stored }: { stored: TenantBrand }) {
  const [look, setLook] = useState(stored);
  const [isChecked, setChecked] = useState(false);
  const saving = useChangeBranding();

  const set = (part: Partial<TenantBrand>) => setLook((before) => ({ ...before, ...part }));
  const changes = changesOf(stored, look);
  const isUnsaved = Object.keys(changes).length > 0;

  function submit() {
    setChecked(true);
    if (!COLOURS.every(({ field }) => isHexColor(look[field]))) return;
    saving.mutate(changes, { onSuccess: setLook });
  }

  return (
    <View style={{ gap: 16 }}>
      <Section title="Logo">
        <SchoolLogo
          url={look.logoUrl}
          isWaiting={'logoUrl' in changes}
          onChange={(logoUrl) => set({ logoUrl })}
        />
      </Section>
      <Section title="Couleurs">
        {COLOURS.map(({ field, label, hint }) => (
          <ColourField
            key={field}
            label={label}
            hint={hint}
            value={look[field]}
            error={isChecked && !isHexColor(look[field]) ? NOT_A_COLOUR : undefined}
            onChange={(colour) => set({ [field]: colour })}
          />
        ))}
      </Section>
      <NotDone what="L'apparence de votre école n'a pas changé." error={saving.error} />
      {saving.isSuccess && !isUnsaved ? (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: SUCCESS_TEXT }}>
          L&apos;apparence de votre école est enregistrée.
        </Text>
      ) : null}
      <Button label="Enregistrer" onPress={submit} loading={saving.isPending} />
      <LeaveQuestion isUnsaved={isUnsaved} isSaving={saving.isPending} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        gap: 12,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

interface ColourFieldProps {
  label: string;
  hint: string;
  value: string;
  error?: string;
  onChange: (colour: string) => void;
}

/** The label of the field and half of what is left beside the sample: it stands on the line. */
const SAMPLE_TOP = 28;
const SAMPLE_SIDE = 36;

function ColourField({ label, hint, value, error, onChange }: ColourFieldProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <FormField
          label={label}
          hint={hint}
          value={value}
          onChangeText={onChange}
          error={error}
          placeholder="#0B7A75"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={COLOUR_LENGTH}
        />
      </View>
      <View
        style={{
          width: SAMPLE_SIDE,
          height: SAMPLE_SIDE,
          marginTop: SAMPLE_TOP,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: isHexColor(value) ? value : colors.paper[100],
        }}
      />
    </View>
  );
}
