import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  RADIUS_PX,
  changedFields,
  isHexColor,
  onceSaved,
  onlyChanged,
  type TenantBrand,
} from '@ecole-saas/shared';
import { Button, FormField, Notice, haptic, semantic } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { NotDone } from '@/components/ui/not-done';
import { PaperSection } from '@/components/ui/paper-section';
import { useChangeBranding } from '@/lib/api/branding';
import { LookPreview } from './look-preview';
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
    haptic('success');
    setOpened(saved);
    setLook((typed) => onceSaved(saved, look, typed));
  }

  function submit() {
    setChecked(true);
    if (!COLOURS.every(({ field }) => isHexColor(look[field]))) return;
    saving.mutate(onlyChanged(look, changed), { onSuccess: show });
  }

  return (
    <View style={{ gap: 24 }}>
      <PaperSection title={t('settings.logo')} help={t('settings.logoHelp')}>
        <SchoolLogo
          url={look.logoUrl}
          isWaiting={changed.includes('logoUrl')}
          onChange={(logoUrl) => set({ logoUrl })}
        />
      </PaperSection>
      <Colours look={look} isChecked={isChecked} onChange={set} />
      <PaperSection title={t('settings.preview.title')} help={t('settings.preview.help')}>
        <LookPreview typed={look.primaryColor} inPlace={opened.primaryColor} />
      </PaperSection>
      <SaveLook saving={saving} isUnsaved={isUnsaved} onSave={submit} />
      <LeaveQuestion isUnsaved={isUnsaved} isSaving={saving.isPending} />
    </View>
  );
}

interface SaveLookProps {
  saving: Pick<ReturnType<typeof useChangeBranding>, 'error' | 'isSuccess' | 'isPending'>;
  isUnsaved: boolean;
  onSave: () => void;
}

/** The button of the form, under what became of the last save. */
function SaveLook({ saving, isUnsaved, onSave }: SaveLookProps) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 12 }}>
      <NotDone what={t('settings.notSaved')} error={saving.error} />
      {saving.isSuccess && !isUnsaved ? (
        <Notice role="positive" accessibilityLiveRegion="polite">
          {t('settings.saved')}
        </Notice>
      ) : null}
      {/* Nothing to save while nothing changed: the button says so by its colour. */}
      <Button
        label={t('common.save')}
        onPress={onSave}
        loading={saving.isPending}
        disabled={!isUnsaved}
      />
    </View>
  );
}

interface ColoursProps {
  look: TenantBrand;
  /** Somebody tried to save: what is not a colour says so. */
  isChecked: boolean;
  onChange: (part: Partial<TenantBrand>) => void;
}

function Colours({ look, isChecked, onChange }: ColoursProps) {
  const { t } = useTranslation();
  return (
    <PaperSection title={t('settings.colours')} help={t('settings.coloursHelp')}>
      <View>
        {COLOURS.map(({ field, label, hint }) => (
          <ColourField
            key={field}
            label={t(label)}
            hint={t(hint)}
            value={look[field]}
            error={isChecked && !isHexColor(look[field]) ? t('settings.notColour') : undefined}
            onChange={(colour) => onChange({ [field]: colour })}
          />
        ))}
      </View>
    </PaperSection>
  );
}

interface ColourFieldProps {
  label: string;
  hint: string;
  value: string;
  error?: string;
  onChange: (colour: string) => void;
}

const SAMPLE_SIDE = 28;
/** From the end of the field to the sample: what the text has at its start. */
const SAMPLE_MARGIN = 10;

/** A colour, typed as its code. Its sample stands inside the field, at its end, whatever its height. */
function ColourField({ label, hint, value, error, onChange }: ColourFieldProps) {
  const { t } = useTranslation();
  return (
    <FormField
      label={label}
      hint={hint}
      value={value}
      onChangeText={onChange}
      error={error}
      placeholder={t('settings.colourExample')}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={COLOUR_LENGTH}
      trailing={
        <View
          style={{
            width: SAMPLE_SIDE,
            height: SAMPLE_SIDE,
            marginEnd: SAMPLE_MARGIN,
            borderRadius: RADIUS_PX.mark,
            borderWidth: 1,
            borderColor: semantic.hairline,
            backgroundColor: isHexColor(value) ? value : semantic.sunken,
          }}
        />
      }
    />
  );
}
