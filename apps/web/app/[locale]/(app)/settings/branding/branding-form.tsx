'use client';

import {
  changedFields,
  isHexColor,
  onceSaved,
  onlyChanged,
  type TenantBrand,
} from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { ColorInput } from '@/components/ui/color-input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useChangeBranding } from '@/lib/api/branding';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

import { SettingsSection } from '../_components/settings-section';

import { LARGEST_KB, LogoUploader } from './logo-uploader';
import { LookPreview } from './look-preview';

/** `primaryHover` is not offered: nothing is painted with it. */
const COLOURS = [
  ['primaryColor', 'main'],
  ['secondaryColor', 'second'],
  ['emailHeaderColor', 'mails'],
] as const satisfies readonly (readonly [keyof TenantBrand, string])[];

/** The colours and the pictures of the school. What is saved applies at once. */
export function BrandingForm({ stored }: { stored: TenantBrand }) {
  // What is kept is read again while the page is open, and a colleague may have changed it.
  const [opened, setOpened] = useState(stored);
  const [brand, setBrand] = useState(stored);
  const [isChecked, setIsChecked] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const change = useChangeBranding();
  const t = useSchoolTexts('settings.look');
  const tCommon = useTranslations('common');

  const set = (part: Partial<TenantBrand>) => setBrand((before) => ({ ...before, ...part }));
  const changed = changedFields(opened, brand);
  useUnsavedChanges(changed.length > 0, change.isPending);

  function show(saved: TenantBrand) {
    setOpened(saved);
    setBrand((typed) => onceSaved(saved, brand, typed));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setIsChecked(true);
    if (!COLOURS.every(([field]) => isHexColor(brand[field]))) return;
    change.mutate(onlyChanged(brand, changed), { onSuccess: show });
  }

  const backToKlasso = () =>
    change.mutate(null, { onSuccess: show, onSettled: () => setIsAsking(false) });

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <SettingsSection title={t('colours')} intro={t('coloursIntro')}>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            {COLOURS.map(([field, colour]) => (
              <FormField
                key={field}
                label={t(colour)}
                hint={t(`${colour}Hint`)}
                error={isChecked && !isHexColor(brand[field]) ? t('notColour') : null}
              >
                <ColorInput
                  value={brand[field]}
                  onChange={(chosen) => set({ [field]: chosen })}
                  pickerLabel={tCommon('colourPickerOf', { label: t(colour) })}
                />
              </FormField>
            ))}
          </div>
          <LookPreview
            before={opened}
            primaryColor={brand.primaryColor}
            secondaryColor={brand.secondaryColor}
          />
        </div>
      </SettingsSection>

      <SettingsSection title={t('pictures')} intro={t('picturesIntro', { max: LARGEST_KB })}>
        <LogoUploader kind="logo" url={brand.logoUrl} onChange={(logoUrl) => set({ logoUrl })} />
        <LogoUploader
          kind="favicon"
          url={brand.faviconUrl}
          onChange={(faviconUrl) => set({ faviconUrl })}
        />
      </SettingsSection>

      <div className="space-y-4 border-t border-hairline pt-8">
        <NotSaved what={t('notSaved')} error={change.error} />
        <div className="flex flex-wrap items-center gap-3">
          {/* Nothing to save until a colour or a picture changes. */}
          <Button type="submit" disabled={changed.length === 0} loading={change.isPending}>
            {tCommon('save')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={change.isPending}
            onClick={() => setIsAsking(true)}
          >
            {t('back')}
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {change.isSuccess && changed.length === 0 && t('saved')}
          </p>
        </div>
      </div>
      <ConfirmDialog
        open={isAsking}
        title={t('backQuestion')}
        description={t('backText')}
        confirmLabel={t('back')}
        destructive
        loading={change.isPending}
        onConfirm={backToKlasso}
        onCancel={() => setIsAsking(false)}
      />
    </form>
  );
}
