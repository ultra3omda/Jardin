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
import { DishPicker } from '@/components/canteen/dish-picker';
import type { MenuDish } from '@/lib/api/canteen';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { canteenMenuSchema, type CanteenMenuValues } from '@/lib/validation/canteen.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface CanteenMenuFormProps {
  defaultValues?: Partial<CanteenMenuValues>;
  /** The dishes the menu serves before any change. */
  servedDishes?: MenuDish[];
  /** Hide the date field on edit (date is the natural key, not editable). */
  hideDate?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: CanteenMenuValues) => void;
  onCancel: () => void;
}

const NO_DISH: MenuDish[] = [];

const COURSES = ['starter', 'main', 'dessert', 'vegetarian'] as const;

export function CanteenMenuForm({
  defaultValues,
  servedDishes = NO_DISH,
  hideDate,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: CanteenMenuFormProps) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<CanteenMenuValues>({
    resolver: useSchemaResolver(canteenMenuSchema),
    defaultValues: {
      date: '',
      starter: '',
      main: '',
      dessert: '',
      vegetarian: '',
      dishIds: [],
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {!hideDate && (
          <FormField
            control={form.control}
            name="date"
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
        )}
        {COURSES.map((course) => (
          <FormField
            key={course}
            control={form.control}
            name={course}
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {course === 'vegetarian' ? t('vegetarianOption') : t(`courses.${course}`)}
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder={t(`examples.${course}`)}
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        <FormField
          control={form.control}
          name="dishIds"
          render={({ field, fieldState }) => (
            <DishPicker
              served={servedDishes}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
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
