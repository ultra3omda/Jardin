'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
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
export function DishModal({ dish = null, onClose }: Props) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const create = useCreateDish();
  const update = useUpdateDish();
  return (
    <Modal
      open
      title={dish ? tCommon('editNamed', { name: dish.name }) : t('newDish')}
      onClose={onClose}
      isBusy={create.isPending || update.isPending}
    >
      <DishForm dish={dish} create={create} update={update} onClose={onClose} />
    </Modal>
  );
}

interface DishFormProps {
  dish: Dish | null;
  /** Owned by the window, which stays open until they are answered. */
  create: ReturnType<typeof useCreateDish>;
  update: ReturnType<typeof useUpdateDish>;
  onClose: () => void;
}

function DishForm({ dish, create, update, onClose }: DishFormProps) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { isPending, error } = dish ? update : create;

  const opened = {
    name: dish?.name ?? '',
    ingredients: list(dish?.ingredients ?? []),
    allergens: list(dish?.allergens ?? []),
  };
  const form = useForm<DishFormValues>({
    resolver: useSchemaResolver(dishFormSchema),
    defaultValues: opened,
  });

  function save(values: DishFormValues) {
    // An emptied list is sent too: this is how an allergen typed by mistake goes away.
    const data = {
      name: values.name,
      ingredients: typedList(values.ingredients),
      allergens: typedList(values.allergens),
    };
    const onSuccess = () => {
      toast.success(t(dish ? 'dishSaved' : 'dishCreated'));
      onClose();
    };
    if (!dish) return create.mutate(data, { onSuccess });
    const changes = onlyChanged(data, changedFields(opened, values));
    update.mutate({ id: dish.id, data: changes }, { onSuccess });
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
