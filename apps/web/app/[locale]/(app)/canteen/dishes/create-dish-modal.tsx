'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useCreateDish, useUpdateDish, type Dish } from '@/lib/api/canteen-reservation';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import { dishFormSchema, type DishFormValues } from '@/lib/validation/canteen-reservation.schemas';
import { typedList } from '@/lib/validation/typed-list';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  open: boolean;
  /** The dish to change; none to create one. */
  dish?: Dish | null;
  onClose: () => void;
}

/** What each field says: its name, an example, and how to fill it. */
const FIELDS = [
  { name: 'name', label: 'dishName', example: 'dishNameExample', hint: null },
  { name: 'ingredients', label: 'ingredients', example: 'ingredientsExample', hint: 'withCommas' },
  {
    name: 'allergens',
    label: 'courses.allergens',
    example: 'allergensExample',
    hint: 'allergensHint',
  },
] as const;

/** Creates a dish of the catalogue, or changes the one given. */
export function DishModal({ open, dish = null, onClose }: Props) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  return (
    <Modal
      open={open}
      title={dish ? tCommon('editNamed', { name: dish.name }) : t('newDish')}
      onClose={onClose}
    >
      <DishForm dish={dish} onClose={onClose} />
    </Modal>
  );
}

function DishForm({ dish, onClose }: { dish: Dish | null; onClose: () => void }) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const createMutation = useCreateDish();
  const updateMutation = useUpdateDish();
  const { isPending, error } = dish ? updateMutation : createMutation;

  const form = useForm<DishFormValues>({
    resolver: useSchemaResolver(dishFormSchema),
    defaultValues: {
      name: dish?.name ?? '',
      ingredients: list(dish?.ingredients ?? []),
      allergens: list(dish?.allergens ?? []),
    },
  });

  function save({ name, ingredients, allergens }: DishFormValues) {
    // The lists are sent even when empty: this is how an allergen typed by mistake goes away.
    const data = {
      name,
      ingredients: typedList(ingredients),
      allergens: typedList(allergens),
    };
    const onSuccess = () => {
      toast.success(t(dish ? 'dishSaved' : 'dishCreated'));
      onClose();
    };
    if (dish) updateMutation.mutate({ id: dish.id, data }, { onSuccess });
    else createMutation.mutate(data, { onSuccess });
  }

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(save)} className="space-y-4">
        {FIELDS.map(({ name, label, example, hint }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem required={name === 'name'}>
                <FormLabel>{t(label)}</FormLabel>
                <FormControl>
                  <Input placeholder={t(example)} {...field} />
                </FormControl>
                {hint && <FormDescription>{t(hint)}</FormDescription>}
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? tCommon('saving') : dish ? tCommon('save') : t('createDish')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
