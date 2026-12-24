'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import type { PayslipLine } from '@/lib/api/hr';
import { payslipLineSchema, type PayslipLineValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SELECT_CLASS } from './field-class';
import { NumberField } from './number-field';

type WrittenLine = Pick<PayslipLine, 'label' | 'kind'>;

export interface PayslipComponentFormProps {
  /** The lines the payslip has already: the same one twice is often a mistake. */
  lines?: readonly WrittenLine[];
  pending: boolean;
  /** `emptyForm` is to be called once the line is recorded, not before. */
  onSubmit: (values: PayslipLineValues, emptyForm: () => void) => void;
}

const isSameText = (one: string, other: string): boolean =>
  one.trim().localeCompare(other.trim(), 'fr', { sensitivity: 'base' }) === 0;

export function PayslipComponentForm({ lines = [], pending, onSubmit }: PayslipComponentFormProps) {
  const form = useForm<PayslipLineValues>({
    resolver: useSchemaResolver(payslipLineSchema(useTranslations('hr.problems'))),
    defaultValues: { label: '', kind: 'EARNING' },
  });
  const [label, kind] = form.watch(['label', 'kind']);
  const twin = lines.find((line) => line.kind === kind && isSameText(line.label, label));

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => onSubmit(values, () => form.reset()))}
        className="space-y-3"
        noValidate
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_8rem]">
          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>Libellé</FormLabel>
                <FormControl>
                  <Input placeholder="Prime de rentrée" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="kind"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <FormControl>
                  <select className={SELECT_CLASS} {...field}>
                    <option value="EARNING">Gain</option>
                    <option value="DEDUCTION">Retenue</option>
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <NumberField
            control={form.control}
            name="amount"
            label="Montant (TND)"
            required
          />
        </div>
        {twin && (
          <p role="status" className="text-sm text-amber-800">
            {`${kind === 'EARNING' ? 'Un gain' : 'Une retenue'} « ${twin.label} » est déjà sur cette fiche.`}
          </p>
        )}
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? 'Veuillez patienter…' : 'Ajouter'}
        </Button>
      </form>
    </Form>
  );
}
