'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { DishPicker } from '@/components/canteen/dish-picker';
import type { MenuDish } from '@/lib/api/canteen';
import { canteenMenuSchema, type CanteenMenuValues } from '@/lib/validation/canteen.schemas';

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

type Course = 'starter' | 'main' | 'dessert' | 'vegetarian';

const NO_DISH: MenuDish[] = [];

const FIELDS: { name: Course; label: string; placeholder: string }[] = [
  { name: 'starter', label: 'Entrée', placeholder: 'Salade de carottes' },
  { name: 'main', label: 'Plat', placeholder: 'Poulet rôti, riz' },
  { name: 'dessert', label: 'Dessert', placeholder: 'Yaourt nature' },
  { name: 'vegetarian', label: 'Option végétarienne', placeholder: 'Gratin de légumes' },
];

export function CanteenMenuForm({
  defaultValues,
  servedDishes = NO_DISH,
  hideDate,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: CanteenMenuFormProps) {
  const form = useForm<CanteenMenuValues>({
    resolver: zodResolver(canteenMenuSchema),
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {!hideDate && (
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {FIELDS.map((f) => (
          <FormField
            key={f.name}
            control={form.control}
            name={f.name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{f.label}</FormLabel>
                <FormControl>
                  <Input placeholder={f.placeholder} {...field} value={field.value ?? ''} />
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
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'En cours…' : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
