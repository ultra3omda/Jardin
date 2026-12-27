'use client';

import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { forwardRef, type InputHTMLAttributes } from 'react';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface ColorInputProps extends Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'aria-describedby' | 'aria-invalid'
> {
  value: string;
  onChange: (hex: string) => void;
  id?: string;
  /** Names both controls. Without it, a `<label>` tied to `id` names the text one. */
  label?: string;
  /** Names the palette; by default, after `label`. */
  pickerLabel?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * V1.6 — Hex color input + native <input type="color"> swatch.
 * - A11y: both controls are named, focus-ring inherited from Input.
 * - Live sync: typing in the hex text input updates the swatch and vice-versa.
 * - Strict: maxLength=7 (#RRGGBB). Server-side hex regex validation catches
 *   anything weird; the swatch handles autocomplete edge-cases.
 */
export const ColorInput = forwardRef<HTMLInputElement, ColorInputProps>(
  ({ value, onChange, id, label, pickerLabel, className, disabled, ...described }, ref) => {
    const t = useTranslations('common');
    const defaultPickerLabel = label ? t('colourPickerOf', { label }) : t('colourPicker');
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <input
          type="color"
          value={value}
          aria-label={pickerLabel ?? defaultPickerLabel}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="h-11 w-11 cursor-pointer rounded-md border border-control bg-card"
        />
        <Input
          {...described}
          ref={ref}
          id={id}
          type="text"
          dir="ltr"
          value={value}
          maxLength={7}
          placeholder={DEFAULT_BRAND.primaryColor}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label ?? (id ? undefined : t('colourCode'))}
          disabled={disabled}
          className="w-32 font-mono"
        />
      </div>
    );
  },
);
ColorInput.displayName = 'ColorInput';
