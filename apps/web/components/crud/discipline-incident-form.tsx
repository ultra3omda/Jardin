'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { StudentPicker } from '@/components/pickers/student-picker';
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
import { ModalActions } from '@/components/ui/modal';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import {
  disciplineSchema,
  SEVERITIES,
  type DisciplineValues,
} from '@/lib/validation/discipline.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface DisciplineIncidentFormProps {
  defaultValues?: Partial<DisciplineValues>;
  /** The pupil of an incident already reported, who does not change. */
  studentName?: string;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: DisciplineValues) => void;
  onCancel: () => void;
}

export function DisciplineIncidentForm({
  defaultValues,
  studentName,
  submitLabel,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: DisciplineIncidentFormProps) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<DisciplineValues>({
    resolver: useSchemaResolver(disciplineSchema),
    defaultValues: {
      studentId: '',
      type: 'MINOR',
      occurredAt: '',
      description: '',
      sanction: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {studentName ? (
          <p className="text-sm font-medium">{studentName}</p>
        ) : (
          <FormField
            control={form.control}
            name="studentId"
            render={({ field: { value, onChange, ref } }) => (
              <FormItem required>
                <FormLabel>{tField('student')}</FormLabel>
                <FormControl>
                  <StudentPicker ref={ref} value={value} onChange={onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('severityOf')}</FormLabel>
              <FormControl>
                <select className={FIELD_CLASS} {...field}>
                  {SEVERITIES.map((severity) => (
                    <option key={severity} value={severity}>
                      {t(`severity.${severity}`)}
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
          name="occurredAt"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('date')}</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('description')}</FormLabel>
              <FormControl>
                <textarea
                  rows={3}
                  className={FIELD_CLASS}
                  placeholder={t('descriptionExample')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sanction"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('sanction')}</FormLabel>
              <FormControl>
                <Input placeholder={t('sanctionExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {notSaved}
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
