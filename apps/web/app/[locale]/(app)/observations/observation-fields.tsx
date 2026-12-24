'use client';

import { useTranslations } from 'next-intl';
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
import {
  OBSERVATION_CATEGORIES,
  type ObservationValues,
} from '@/lib/validation/observations.schemas';

export const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

/** What an observation says: the same fields when it is written and when it is corrected. */
export function ObservationFields() {
  const t = useTranslations('observations');
  const tField = useTranslations('fields');
  const { control } = useFormContext<ObservationValues>();
  return (
    <>
      <FormField
        control={control}
        name="category"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{tField('category')}</FormLabel>
            <FormControl>
              <select className={FIELD_CLASS} {...field}>
                {OBSERVATION_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`categories.${category}`)}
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
            <FormLabel>{tField('title')}</FormLabel>
            <FormControl>
              <Input placeholder={t('titleExample')} {...field} />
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
            <FormLabel>{t('text')}</FormLabel>
            <FormControl>
              <textarea
                rows={4}
                className={FIELD_CLASS}
                placeholder={t('textExample')}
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
              <FormLabel>{t('visible')}</FormLabel>
            </div>
            <FormDescription>{t('visibleHint')}</FormDescription>
          </FormItem>
        )}
      />
    </>
  );
}
