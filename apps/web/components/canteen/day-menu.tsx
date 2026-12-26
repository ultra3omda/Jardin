'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Surface } from '@/components/ui/card';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { getMenuOf, MENUS_KEY } from '@/lib/api/canteen';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';

import { MenuContents } from './menu-contents';

const LONG_DAY = { weekday: 'long', day: 'numeric', month: 'long' } as const;

/** What is served that day. Without a menu, no allergy can be compared with a dish: it says so. */
export function DayMenu({ day }: { day: string }) {
  const t = useTranslations('canteen');
  const format = useFormats();
  const titleId = useId();
  const {
    data: menu,
    isLoading,
    isError,
    refetch,
  } = useResource([...MENUS_KEY, 'day', day], (token) => getMenuOf(token, day));

  return (
    <Surface asChild>
      <section aria-labelledby={titleId} className="space-y-3">
        <h2 id={titleId} className="text-base font-semibold leading-6">
          {t('menuOn', { day: format.day(day, LONG_DAY) })}
        </h2>
        {isError ? (
          <ErrorRetry message={t('menuNotLoaded')} onRetry={refetch} />
        ) : isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : menu ? (
          <MenuContents
            menu={menu}
            className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3"
          />
        ) : (
          <p className="text-sm">
            {t('noMenuThatDay')}{' '}
            <Link
              href="/canteen"
              className="rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {t('addTheMenu')}
            </Link>
          </p>
        )}
      </section>
    </Surface>
  );
}
