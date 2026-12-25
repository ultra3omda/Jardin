'use client';

import { dishesBesideCourses } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import type { CanteenMenu } from '@/lib/api/canteen';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

const TERM = 'text-xs font-medium text-muted-foreground';

const COURSES = ['starter', 'main', 'dessert'] as const;

/**
 * What a menu serves and contains. A course that nobody wrote is only shown when no
 * dish of the catalogue says what is served. Allergens nobody wrote are said to be
 * missing: a blank would look like a menu without any.
 */
export function MenuContents({ menu, className }: { menu: CanteenMenu; className?: string }) {
  const t = useTranslations('canteen');
  const { list } = useFormats();
  const { vegetarian, dishes, allergens } = menu;
  const courses = COURSES.filter((course) => menu[course] || dishes.length === 0);
  const otherDishes = dishesBesideCourses(menu);

  return (
    <dl className={cn('text-sm', className)}>
      {courses.map((course) => (
        <div key={course}>
          <dt className={TERM}>{t(`courses.${course}`)}</dt>
          <dd>{menu[course] || '—'}</dd>
        </div>
      ))}
      {vegetarian && (
        <div className="rounded-md bg-green-50 px-2 py-1">
          <dt className="text-xs font-medium text-green-700">{t('courses.vegetarian')}</dt>
          <dd className="text-xs text-green-800">{vegetarian}</dd>
        </div>
      )}
      {otherDishes.length > 0 && (
        <div>
          <dt className={TERM}>{t('courses.dishes')}</dt>
          <dd>{list(otherDishes)}</dd>
        </div>
      )}
      <div>
        <dt className={TERM}>{t('courses.allergens')}</dt>
        <dd className={cn(allergens.length > 0 && 'font-medium')}>
          {list(allergens) || t('allergensUnknown')}
        </dd>
      </div>
    </dl>
  );
}
