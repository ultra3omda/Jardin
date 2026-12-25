'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StudentPicker } from '@/components/pickers/student-picker';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { healthRecordSchema, type HealthRecordValues } from '@/lib/validation/health.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface HealthRecordFormProps {
  defaultValues?: Partial<HealthRecordValues>;
  /** When true the studentId field is hidden (record already bound to a student). */
  hideStudentId?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: HealthRecordValues) => void;
  onCancel: () => void;
}

const FIELDS = [
  'bloodType',
  'allergies',
  'chronicConditions',
  'medications',
  'dietaryRestrictions',
  'doctorName',
  'doctorPhone',
  'emergencyContactName',
  'emergencyContactPhone',
  'notes',
] as const;

/** The examples that no language changes. The name of a doctor needs none. */
const SAME_EXAMPLES = {
  bloodType: 'O+',
  doctorName: undefined,
  doctorPhone: '+216 …',
  emergencyContactPhone: '+216 …',
} as const;

const isTheSame = (name: string): name is keyof typeof SAME_EXAMPLES => name in SAME_EXAMPLES;

const READ_BY_THE_KITCHEN: string[] = ['allergies', 'dietaryRestrictions'];
const PHONES: string[] = ['doctorPhone', 'emergencyContactPhone'];

export function HealthRecordForm({
  defaultValues,
  hideStudentId,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: HealthRecordFormProps) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<HealthRecordValues>({
    resolver: useSchemaResolver(healthRecordSchema),
    defaultValues: {
      studentId: '',
      bloodType: '',
      allergies: '',
      chronicConditions: '',
      medications: '',
      dietaryRestrictions: '',
      doctorName: '',
      doctorPhone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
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
        {FIELDS.map((name) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t(`fields.${name}`)}</FormLabel>
                <FormControl>
                  <Input
                    type={PHONES.includes(name) ? 'tel' : 'text'}
                    placeholder={isTheSame(name) ? SAME_EXAMPLES[name] : t(`examples.${name}`)}
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                {READ_BY_THE_KITCHEN.includes(name) && (
                  <FormDescription>{t('readByKitchen')}</FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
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
