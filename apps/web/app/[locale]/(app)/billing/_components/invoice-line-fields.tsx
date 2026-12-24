'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, type ReactElement } from 'react';
import { useFieldArray, useWatch, type ControllerRenderProps } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import {
  EMPTY_LINE,
  LONGEST_LABEL,
  MOST_LINES,
  totalOf,
  type TypedInvoice,
} from '@/lib/billing/invoice-schema';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';
import { DECIMALS } from '@/lib/validation/typed-amount';

/** The label on its own row on a phone, everything on one row from there up. */
const ROW = 'grid grid-cols-[5rem_1fr_2.5rem] gap-2 sm:grid-cols-[1fr_5rem_8rem_2.5rem]';

/** What is billed, line by line, and what it adds up to. */
export function InvoiceLineFields() {
  const t = useTranslations('invoices');
  const { fields, append, remove } = useFieldArray<TypedInvoice, 'lines'>({ name: 'lines' });
  const add = useRef<HTMLButtonElement>(null);

  function takeOut(index: number) {
    remove(index);
    // The button that had the focus is gone with its line.
    add.current?.focus();
  }

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">{t('lines')}</legend>
      <div aria-hidden="true" className={`${ROW} hidden text-xs text-muted-foreground sm:grid`}>
        <span>{t('line')}</span>
        <span>{t('quantity')}</span>
        <span>{t('unitPrice')}</span>
      </div>
      {fields.map(({ id }, index) => (
        <LineFields
          key={id}
          index={index}
          onRemove={fields.length > 1 ? () => takeOut(index) : undefined}
        />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          ref={add}
          type="button"
          variant="outline"
          size="sm"
          disabled={fields.length >= MOST_LINES}
          onClick={() => append(EMPTY_LINE)}
        >
          <Plus className="me-1 h-4 w-4" aria-hidden="true" />
          {t('addLine')}
        </Button>
        <Total />
      </div>
    </fieldset>
  );
}

function LineFields({ index, onRemove }: { index: number; onRemove?: () => void }) {
  const t = useTranslations('invoices');
  const number = index + 1;
  return (
    <div className={ROW}>
      <LineField
        name={`lines.${index}.label`}
        label={t('lineLabel', { number })}
        className="col-span-3 sm:col-span-1"
        control={(field) => (
          <Input
            autoComplete="off"
            placeholder={t('lineExample')}
            maxLength={LONGEST_LABEL}
            {...field}
          />
        )}
      />
      <LineField
        name={`lines.${index}.quantity`}
        label={t('lineQuantity', { number })}
        heading={t('quantity')}
        control={(field) => <NumberInput inputMode="numeric" {...field} />}
      />
      <LineField
        name={`lines.${index}.unitPrice`}
        label={t('linePrice', { number })}
        heading={t('unitPrice')}
        control={(field) => <NumberInput decimals={DECIMALS} {...field} />}
      />
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="self-end sm:self-start"
          aria-label={t('removeLine', { number })}
          onClick={onRemove}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

interface LineFieldProps {
  name: string;
  label: string;
  /** A phone shows this one word instead: the whole name does not fit above a narrow field. */
  heading?: string;
  className?: string;
  control: (field: ControllerRenderProps & { className: string }) => ReactElement;
}

/** Its name is only seen on a phone, where no heading stands above the fields. */
function LineField({ name, label, heading, className, control }: LineFieldProps) {
  return (
    <FormField
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel
            className={cn('text-xs text-muted-foreground', heading ? 'sr-only' : 'sm:sr-only')}
          >
            {label}
          </FormLabel>
          {heading && (
            <p aria-hidden="true" className="!mt-0 text-xs text-muted-foreground sm:hidden">
              {heading}
            </p>
          )}
          {/* Its hidden name leaves no gap: the field stands level with the bin of its line. */}
          <FormControl>{control({ ...field, className: 'sm:!mt-0' })}</FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function Total() {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const lines = useWatch<TypedInvoice, 'lines'>({ name: 'lines' });
  return (
    <p className="flex items-baseline gap-2 text-sm">
      {t('total')}
      <output className="text-base font-semibold tabular-nums text-navy-900">
        {money(totalOf(lines))}
      </output>
    </p>
  );
}
