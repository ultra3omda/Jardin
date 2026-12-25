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
import { mealPlanSchema, REGIMES, type MealPlanValues } from '@/lib/validation/canteen.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface MealPlanFormProps {
  defaultValues?: Partial<MealPlanValues>;
  hideStudentId?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: MealPlanValues) => void;
  onCancel: () => void;
}

export function MealPlanForm({
  defaultValues,
  hideStudentId,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: MealPlanFormProps) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<MealPlanValues>({
    resolver: useSchemaResolver(mealPlanSchema),
    defaultValues: {
      studentId: '',
      regime: 'STANDARD',
      allergies: '',
      active: true,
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
          name="regime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('diet')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field} value={field.value ?? 'STANDARD'}>
                  {REGIMES.map((regime) => (
                    <option key={regime} value={regime}>
                      {t(`regimes.${regime}`)}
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
          name="allergies"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('allergies')}</FormLabel>
              <FormControl>
                <Input placeholder={t('allergiesExample')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="active"
          render={({ field }) => (
            <FormItem>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={field.value ?? true}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                <span className="text-sm">{t('followed')}</span>
              </label>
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
                <Input placeholder={t('notesExample')} {...field} value={field.value ?? ''} />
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
