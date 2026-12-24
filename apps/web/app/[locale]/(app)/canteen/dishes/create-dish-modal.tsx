'use client';

import { zodResolver } from '@hookform/resolvers/zod';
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
import { useToast } from '@/lib/ui/use-toast';
import { dishFormSchema, type DishFormValues } from '@/lib/validation/canteen-reservation.schemas';

interface Props {
  open: boolean;
  /** The dish to change; none to create one. */
  dish?: Dish | null;
  onClose: () => void;
}

interface DishFieldProps {
  name: keyof DishFormValues;
  label: string;
  placeholder: string;
  hint?: string;
  required?: boolean;
}

const FIELDS: DishFieldProps[] = [
  { name: 'name', label: 'Nom du plat', placeholder: 'Couscous au poulet', required: true },
  {
    name: 'ingredients',
    label: 'Ingrédients',
    placeholder: 'semoule, poulet, carottes, pois chiches',
    hint: 'Séparés par des virgules.',
  },
  {
    name: 'allergens',
    label: 'Allergènes',
    placeholder: 'gluten, fruits à coque',
    hint: 'Séparés par des virgules. Ils sont affichés sur les menus et comparés aux allergies des enfants.',
  },
];

/** Parse a comma-separated string into a trimmed, de-duplicated list of tags. */
function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const v = part.trim();
    if (v) seen.add(v);
  }
  return [...seen];
}

/** Creates a dish of the catalogue, or changes the one given. */
export function DishModal({ open, dish = null, onClose }: Props) {
  return (
    <Modal
      open={open}
      title={dish ? `Modifier « ${dish.name} »` : 'Nouveau plat'}
      onClose={onClose}
    >
      <DishForm dish={dish} onClose={onClose} />
    </Modal>
  );
}

function DishForm({ dish, onClose }: { dish: Dish | null; onClose: () => void }) {
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const createMutation = useCreateDish();
  const updateMutation = useUpdateDish();
  const { isPending, error } = dish ? updateMutation : createMutation;

  const form = useForm<DishFormValues>({
    resolver: zodResolver(dishFormSchema),
    defaultValues: {
      name: dish?.name ?? '',
      ingredients: dish?.ingredients.join(', ') ?? '',
      allergens: dish?.allergens.join(', ') ?? '',
    },
  });

  function save({ name, ingredients, allergens }: DishFormValues) {
    // The lists are sent even when empty: this is how an allergen typed by mistake goes away.
    const data = {
      name,
      ingredients: parseTags(ingredients),
      allergens: parseTags(allergens),
    };
    const onSuccess = () => {
      toast.success(dish ? 'Plat mis à jour.' : 'Plat créé.');
      onClose();
    };
    if (dish) updateMutation.mutate({ id: dish.id, data }, { onSuccess });
    else createMutation.mutate(data, { onSuccess });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)} className="space-y-4">
        {FIELDS.map(({ name, label, placeholder, hint, required }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem required={required}>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <Input placeholder={placeholder} {...field} />
                </FormControl>
                {hint && <FormDescription>{hint}</FormDescription>}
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
            Annuler
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Enregistrement…' : dish ? 'Enregistrer' : 'Créer le plat'}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
