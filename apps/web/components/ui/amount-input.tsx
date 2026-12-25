'use client';

import { forwardRef, useId } from 'react';

import { Input } from '@/components/ui/input';
import { useNumberText, type NumberInputProps } from '@/components/ui/number-input';
import { useFormats } from '@/lib/i18n/use-formats';
import { DECIMALS, isInMillimes } from '@/lib/validation/typed-amount';

/** A space, a point or a comma, those of Arabic keyboards too: what may be misread. */
const SEPARATOR = /[\s.,\u060c\u066b\u066c]/;

interface AmountInputProps extends NumberInputProps {
  /** Dinars when it is left out. */
  currency?: string;
}

/**
 * A field for money, read the way the page writes it. « 1,450 » is worth a thousand times more in
 * English than in French: as soon as a separator is typed, what was read stands under the field.
 * See `NumberInput` for what it is worth left empty.
 */
export const AmountInput = forwardRef<HTMLInputElement, AmountInputProps>(function AmountInput(
  { value, onChange, currency, 'aria-describedby': described, ...input },
  ref,
) {
  const { mark, money, readAmount } = useFormats();
  const text = useNumberText({
    value,
    onChange,
    read: readAmount,
    write: (amount) => mark(amount, DECIMALS),
  });
  const id = useId();
  const isRead = text.isTyped && SEPARATOR.test(text.value) && isInMillimes(value);

  return (
    <>
      <Input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        {...input}
        aria-describedby={[described, isRead && id].filter(Boolean).join(' ') || undefined}
        value={text.value}
        onChange={text.onChange}
      />
      {/* `!mt-0`: it takes no room as long as it says nothing. */}
      <p id={id} role="status" className="!mt-0 text-xs tabular-nums text-muted-foreground">
        {isRead && <span className="block pt-1">{money(value, currency)}</span>}
      </p>
    </>
  );
});
