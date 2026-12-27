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
import { TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  OBSERVATION_CATEGORIES,
  type ObservationValues,
} from '@/lib/validation/observations.schemas';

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
              <Select {...field}>
                {OBSERVATION_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`categories.${category}`)}
                  </option>
                ))}
              </Select>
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
                className={TEXTAREA_CLASS}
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
            <div className="flex min-h-11 items-center gap-3">
              <FormControl>
                <input
                  {...field}
                  type="checkbox"
                  checked={value}
                  onChange={(event) => onChange(event.target.checked)}
                  className="h-5 w-5 shrink-0 rounded-sm border-control accent-primary"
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
