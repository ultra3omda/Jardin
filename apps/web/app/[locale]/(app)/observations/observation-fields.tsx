'use client';

import { useFormContext } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { OBSERVATION_CATEGORY_LABELS } from '@/lib/api/observations';
import {
  OBSERVATION_CATEGORIES,
  type ObservationValues,
} from '@/lib/validation/observations.schemas';

export const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

/** What an observation says: the same fields when it is written and when it is corrected. */
export function ObservationFields() {
  const { control } = useFormContext<ObservationValues>();
  return (
    <>
      <FormField
        control={control}
        name="category"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Catégorie</FormLabel>
            <FormControl>
              <select className={FIELD_CLASS} {...field}>
                {OBSERVATION_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {OBSERVATION_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="title"
        render={({ field }) => (
          <FormItem required>
            <FormLabel>Titre</FormLabel>
            <FormControl>
              <Input placeholder="Progrès en expression orale" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="content"
        render={({ field }) => (
          <FormItem required>
            <FormLabel>Observation</FormLabel>
            <FormControl>
              <textarea
                rows={4}
                className={FIELD_CLASS}
                placeholder="Ce que vous avez remarqué…"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="visibleToParent"
        render={({ field: { value, onChange, ...field } }) => (
          <FormItem>
            <div className="flex items-center gap-2">
              <FormControl>
                <input
                  {...field}
                  type="checkbox"
                  checked={value}
                  onChange={(event) => onChange(event.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
              </FormControl>
              <FormLabel>Visible par les parents</FormLabel>
            </div>
            <FormDescription>
              Ils sont prévenus une fois, dès qu&apos;elle devient visible.
            </FormDescription>
          </FormItem>
        )}
      />
    </>
  );
}
