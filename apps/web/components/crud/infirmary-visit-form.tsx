'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberField } from '@/components/crud/number-field';
import { StudentPicker } from '@/components/pickers/student-picker';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import {
  infirmaryVisitSchema,
  OUTCOMES,
  type InfirmaryVisitValues,
} from '@/lib/validation/health.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

/** Shown in the empty field, to say that a decimal is welcome. */
const USUAL_TEMPERATURE = 37.5;

export interface InfirmaryVisitFormProps {
  defaultValues?: Partial<InfirmaryVisitValues>;
  /** When true the pupil cannot be changed (visit already recorded for a pupil). */
  hideStudentId?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: InfirmaryVisitValues) => void;
  onCancel: () => void;
}

export function InfirmaryVisitForm({
  defaultValues,
  hideStudentId,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: InfirmaryVisitFormProps) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { mark } = useFormats();
  const form = useForm<InfirmaryVisitValues>({
    resolver: useSchemaResolver(infirmaryVisitSchema),
    defaultValues: {
      studentId: '',
      visitedAt: '',
      reason: '',
      treatment: '',
      outcome: 'RETURNED_TO_CLASS',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {!hideStudentId && (
          <FormField
            control={form.control}
            name="studentId"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>{tField('student')}</FormLabel>
                <FormControl>
                  <StudentPicker value={field.value ?? ''} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="visitedAt"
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
          name="reason"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('reason')}</FormLabel>
              <FormControl>
                <Input placeholder={t('reasonExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="treatment"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('treatment')}</FormLabel>
              <FormControl>
                <Input placeholder={t('treatmentExample')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <NumberField
          control={form.control}
          name="temperature"
          label={t('temperature')}
          placeholder={mark(USUAL_TEMPERATURE)}
        />
        <FormField
          control={form.control}
          name="outcome"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('outcome')}</FormLabel>
              <FormControl>
                <select
                  className={SELECT_CLASS}
                  {...field}
                  value={field.value ?? 'RETURNED_TO_CLASS'}
                >
                  {OUTCOMES.map((outcome) => (
                    <option key={outcome} value={outcome}>
                      {t(`outcomes.${outcome}`)}
                    </option>
                  ))}
                </select>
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
