import { useState, type ComponentProps } from 'react';

import { FormField } from '@klasso/ui-mobile';
import { readAmount } from '@/lib/billing/millimes';
import { cleanAmount, formatAmount, typedAmount } from '@/lib/school/money';

type FieldProps = Omit<ComponentProps<typeof FormField>, 'keyboardType' | 'clean' | 'reading'>;

interface AmountFieldProps extends FieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /** Dinars when it is left out. */
  currency?: string;
}

/**
 * A field for money, typed the way the app writes it. « 1,450 » is worth a thousand times more in
 * English than in French: as soon as a separator is typed, what was read stands under the field.
 */
export function AmountField({ value, onChangeText, currency, ...field }: AmountFieldProps) {
  const [isTyped, setTyped] = useState(false);
  const amount = isTyped && /\D/.test(value) ? readAmount(value) : null;
  return (
    <FormField
      placeholder={typedAmount(0)}
      {...field}
      value={value}
      onChangeText={(text) => {
        setTyped(true);
        onChangeText(text);
      }}
      keyboardType="decimal-pad"
      clean={cleanAmount}
      reading={amount === null ? undefined : formatAmount(amount, currency)}
    />
  );
}
