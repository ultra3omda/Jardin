'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import {
  safetyDrillSchema,
  DRILL_TYPES,
  type SafetyDrillValues,
} from '@/lib/validation/security.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface SafetyDrillFormProps {
  defaultValues?: Partial<SafetyDrillValues>;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: SafetyDrillValues) => void;
  onCancel: () => void;
}

export function SafetyDrillForm({
  defaultValues,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: SafetyDrillFormProps) {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<SafetyDrillValues>({
    resolver: useSchemaResolver(safetyDrillSchema),
    defaultValues: { type: 'FIRE', conductedAt: '', notes: '', ...defaultValues },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('drillType')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field} value={field.value ?? 'FIRE'}>
                  {DRILL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`drillTypes.${type}`)}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="conductedAt"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('dateAndTime')}</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="durationMin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('duration')}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={1440}
                  placeholder="15"
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('notes')}</FormLabel>
              <FormControl>
                <Input placeholder={t('drillNotesExample')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tCommon('saving') : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
