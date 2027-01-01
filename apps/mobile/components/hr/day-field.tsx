import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, plainDigits } from '@klasso/ui-mobile';

type DayFieldProps = Omit<
  ComponentProps<typeof FormField>,
  'autoCapitalize' | 'keyboardType' | 'clean'
>;

/** A day, or a month, typed in the digits of any keyboard: « ٢٠٢٧-٠١-٠٤ » is 2027-01-04. */
export function DayField(field: DayFieldProps) {
  const { t } = useTranslation();
  return (
    <FormField
      placeholder={t('fields.dateFormat')}
      {...field}
      autoCapitalize="none"
      keyboardType="numbers-and-punctuation"
      clean={plainDigits}
    />
  );
}
