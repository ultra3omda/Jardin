'use client';

import { DEFAULT_BRAND, isHexColor, type TenantBrand } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { ColorInput } from '@/components/ui/color-input';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { completeOnboarding, type OnboardingStatus } from '@/lib/api/onboarding';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { isSessionOver, renewSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { LogoField } from './logo-field';
import { LookPreview } from './look-preview';

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 100;

type Look = Pick<TenantBrand, 'primaryColor' | 'secondaryColor' | 'logoUrl'>;

/** What was changed here, and nothing else: the rest goes on following the look of Klasso. */
function chosenLook(before: Look, now: Look): Partial<Look> | null {
  const fields = Object.keys(now) as (keyof Look)[];
  const chosen = fields.filter((field) => now[field] !== before[field]);
  if (chosen.length === 0) return null;
  return Object.fromEntries(chosen.map((field) => [field, now[field]]));
}

interface SchoolFormProps {
  status: OnboardingStatus;
  onSaved: () => void;
}

/** The name, the colours and the logo of a new school. */
export function SchoolForm({ status, onSaved }: SchoolFormProps) {
  const t = useTranslations('onboarding');
  const errorMessage = useErrorMessage();
  const token = useAuthStore((s) => s.accessToken);
  const [name, setName] = useState(status.organization.name);
  const [primaryColor, setPrimaryColor] = useState(status.brand.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(status.brand.secondaryColor);
  const [logoUrl, setLogoUrl] = useState(status.brand.logoUrl);
  const [isChecked, setChecked] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const isNameTooShort = name.trim().length < NAME_MIN_LENGTH;
  const canSave = !isNameTooShort && isHexColor(primaryColor) && isHexColor(secondaryColor);

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    setChecked(true);
    if (!canSave || !token) return;
    setSaving(true);
    setFailure(null);
    try {
      const brand = chosenLook(status.brand, { primaryColor, secondaryColor, logoUrl });
      await completeOnboarding(token, { name: name.trim(), ...(brand && { brand }) });
      // The session says whether the school is set up: without the new one, the app sends back here.
      await renewSession();
      onSaved();
    } catch (error) {
      if (!isSessionOver(error)) setFailure(error);
      setSaving(false);
    }
  }

  const colorField = (label: string, value: string, onChange: (hex: string) => void) => (
    <FormField label={label} error={isChecked && !isHexColor(value) ? t('invalidColor') : null}>
      <ColorInput
        value={value}
        onChange={onChange}
        pickerLabel={t('colorPicker', { color: label })}
      />
    </FormField>
  );

  return (
    <form className="space-y-8" onSubmit={(event) => void save(event)} noValidate>
      <FormField
        label={t('name')}
        required={false}
        error={isChecked && isNameTooShort ? t('nameTooShort') : null}
      >
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={NAME_MAX_LENGTH}
          autoComplete="organization"
        />
      </FormField>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {t('look')}
        </legend>
        <p className="text-sm text-muted-foreground">{t('lookHint')}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {colorField(t('primaryColor'), primaryColor, setPrimaryColor)}
          {colorField(t('secondaryColor'), secondaryColor, setSecondaryColor)}
        </div>
        <LookPreview
          before={{ ...DEFAULT_BRAND, ...status.brand }}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
        />
        <LogoField onSent={setLogoUrl} />
      </fieldset>

      {/* What was typed stays: the same button sends it again. */}
      {failure ? <Notice role="negative">{errorMessage(failure)}</Notice> : null}

      {/* The one filled button of the page. It keeps its name and its width while it saves. */}
      <Button type="submit" loading={isSaving} className="w-full">
        {t('submit')}
      </Button>
    </form>
  );
}
