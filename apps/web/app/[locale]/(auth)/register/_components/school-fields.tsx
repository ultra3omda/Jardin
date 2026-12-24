import type { Control } from 'react-hook-form';

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import type { RegisterFormValues } from '@/lib/validation/auth.schemas';

import { TextField } from './text-field';

/** The school to create, asked for only when the invitation leads into none. */
export function SchoolFields({ control }: { control: Control<RegisterFormValues> }) {
  return (
    <>
      <TextField
        control={control}
        name="tenant.name"
        label="Nom de l'établissement"
        placeholder="École Pilote Saint-Anne"
      />
      <TextField
        control={control}
        name="tenant.slug"
        label="Slug"
        placeholder="ecole-pilote-saint-anne"
        hint="Identifiant unique en minuscules. Sert à l'URL et à la connexion."
      />
      <FormField
        control={control}
        name="tenant.type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Type d&apos;établissement</FormLabel>
            <FormControl>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                {...field}
              >
                <option value="KINDERGARTEN">Jardin d&apos;enfants / Maternelle</option>
                <option value="PRIMARY_SCHOOL">École primaire</option>
                <option value="MIXED">Établissement mixte</option>
              </select>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
