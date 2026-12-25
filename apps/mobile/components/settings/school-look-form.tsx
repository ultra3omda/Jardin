import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  changedFields,
  isHexColor,
  onceSaved,
  onlyChanged,
  type TenantBrand,
} from '@ecole-saas/shared';
import { Button, FormField, colors, radius } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { NotDone } from '@/components/ui/not-done';
import { useChangeBranding } from '@/lib/api/branding';
import { SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import { SchoolLogo } from './school-logo';

/** `primaryHover` is not offered: nothing is painted with it. */
const COLOURS = [
  { field: 'primaryColor', label: 'settings.main', hint: 'settings.mainHint' },
  { field: 'secondaryColor', label: 'settings.second', hint: 'settings.secondHint' },
  { field: 'emailHeaderColor', label: 'settings.mails', hint: 'settings.mailsHint' },
] as const satisfies readonly { field: keyof TenantBrand; label: string; hint: string }[];

const COLOUR_LENGTH = '#RRGGBB'.length;

/** The logo and the colours of the school. What is saved applies at once, for everybody. */
export function SchoolLookForm({ stored }: { stored: TenantBrand }) {
  const { t } = useTranslation();
  // What is kept is read again while the page is open, and a colleague may have changed it.
  const [opened, setOpened] = useState(stored);
  const [look, setLook] = useState(stored);
  const [isChecked, setChecked] = useState(false);
  const saving = useChangeBranding();

  const set = (part: Partial<TenantBrand>) => setLook((before) => ({ ...before, ...part }));
  const changed = changedFields(opened, look);
  const isUnsaved = changed.length > 0;

  function show(saved: TenantBrand) {
    setOpened(saved);
    setLook((typed) => onceSaved(saved, look, typed));
  }

  function submit() {
    setChecked(true);
    if (!COLOURS.every(({ field }) => isHexColor(look[field]))) return;
    saving.mutate(onlyChanged(look, changed), { onSuccess: show });
  }

  return (
    <View style={{ gap: 16 }}>
      <Section title={t('settings.logo')}>
        <SchoolLogo
          url={look.logoUrl}
          isWaiting={changed.includes('logoUrl')}
          onChange={(logoUrl) => set({ logoUrl })}
        />
      </Section>
      <Section title={t('settings.colours')}>
        {COLOURS.map(({ field, label, hint }) => (
          <ColourField
            key={field}
            label={t(label)}
            hint={t(hint)}
            value={look[field]}
            error={isChecked && !isHexColor(look[field]) ? t('settings.notColour') : undefined}
            onChange={(colour) => set({ [field]: colour })}
          />
        ))}
      </Section>
      <NotDone what={t('settings.notSaved')} error={saving.error} />
      {saving.isSuccess && !isUnsaved ? (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: SUCCESS_TEXT }}>
          {t('settings.saved')}
        </Text>
      ) : null}
      <Button label={t('common.save')} onPress={submit} loading={saving.isPending} />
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
