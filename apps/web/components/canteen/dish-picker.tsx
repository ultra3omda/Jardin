'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Link } from '@/i18n/routing';
import type { MenuDish } from '@/lib/api/canteen';
import { useDishes } from '@/lib/api/canteen-reservation';
import { useFormats } from '@/lib/i18n/use-formats';

export interface DishPickerProps {
  /** Dishes already on the menu: proposed even when the catalogue no longer has them. */
  served: MenuDish[];
  /** Ids of the ticked dishes. */
  value: string[];
  onChange: (dishIds: string[]) => void;
  error?: string;
}

/** The dishes a menu serves, to tick in the catalogue. Each one shows its allergens. */
export function DishPicker({ served, value, onChange, error }: DishPickerProps) {
  const t = useTranslations('canteen');
  const { list } = useFormats();
  const id = useId();
  const { data: catalogue, isLoading, isError, refetch } = useDishes();
  const others = (catalogue ?? []).filter(
    (dish) => dish.active && !served.some((onMenu) => onMenu.id === dish.id),
  );
  const dishes: MenuDish[] = [...served, ...others];

  const toggle = (dishId: string) =>
    onChange(
      value.includes(dishId) ? value.filter((other) => other !== dishId) : [...value, dishId],
    );

  return (
    <fieldset aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}>
      <legend className="text-sm font-medium leading-none">{t('courses.dishes')}</legend>
      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-md border border-control bg-card p-2">
        {dishes.map((dish) => (
          <label
            key={dish.id}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm px-2 py-1.5 hover:bg-sunken"
          >
            <input
              type="checkbox"
              checked={value.includes(dish.id)}
              onChange={() => toggle(dish.id)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded-sm accent-primary"
            />
            <span className="text-sm">
              {dish.name}
              <span className="block text-sm text-muted-foreground">
                {list(dish.allergens) || t('noAllergens')}
              </span>
            </span>
          </label>
        ))}
        {isLoading && <p className="p-1 text-sm text-muted-foreground">{t('loadingDishes')}</p>}
        {isError && <ErrorRetry message={t('dishesNotLoaded')} onRetry={refetch} />}
        {catalogue && dishes.length === 0 && (
          <p className="p-1 text-sm text-muted-foreground">
            {t('emptyCatalogue')}{' '}
            <Link
              href="/canteen/dishes"
              className="rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('addDishes')}
            </Link>
          </p>
        )}
      </div>
      <p id={`${id}-hint`} className="mt-2 text-sm text-muted-foreground">
        {t('allergensCompared')}
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium text-negative">
          {error}
        </p>
      )}
    </fieldset>
  );
}
