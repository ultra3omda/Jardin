'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { vaccinationSchema, type VaccinationValues } from '@/lib/validation/health.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface VaccinationFormProps {
  defaultValues?: Partial<VaccinationValues>;
  /** When true the pupil cannot be changed (vaccination already recorded for a pupil). */
  hideStudentId?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: VaccinationValues) => void;
  onCancel: () => void;
}

export function VaccinationForm({
  defaultValues,
  hideStudentId,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: VaccinationFormProps) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<VaccinationValues>({
    resolver: useSchemaResolver(vaccinationSchema),
    defaultValues: {
      studentId: '',
      vaccineName: '',
      administeredAt: '',
      nextDueAt: '',
      notes: '',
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
          name="vaccineName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('vaccine')}</FormLabel>
              <FormControl>
                <Input placeholder={t('vaccineExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="administeredAt"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('dateGiven')}</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="nextDueAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('nextBooster')}</FormLabel>
              <FormControl>
                <Input type="date" {...field} value={field.value ?? ''} />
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
                <Input
                  placeholder={t('vaccinationNotesExample')}
                  {...field}
                  value={field.value ?? ''}
                />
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
