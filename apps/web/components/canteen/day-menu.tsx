'use client';

import { useId } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Link } from '@/i18n/routing';
import { getMenuOf, MENUS_KEY } from '@/lib/api/canteen';
import { formatDay } from '@/lib/api/school-clock';
import { useResource } from '@/lib/hooks/use-resource';

import { MenuContents } from './menu-contents';

const LONG_DAY = { weekday: 'long', day: 'numeric', month: 'long' } as const;

/** What is served that day. Without a menu, no allergy can be compared with a dish: it says so. */
export function DayMenu({ day }: { day: string }) {
  const titleId = useId();
  const {
    data: menu,
    isLoading,
    isError,
    refetch,
  } = useResource([...MENUS_KEY, 'day', day], (token) => getMenuOf(token, day));

  return (
    <section aria-labelledby={titleId} className="space-y-3 rounded-xl border bg-card p-4">
      <h2 id={titleId} className="font-semibold">
        Menu du {formatDay(day, LONG_DAY)}
      </h2>
      {isError ? (
        <ErrorRetry message="Impossible de charger le menu de ce jour." onRetry={refetch} />
      ) : isLoading ? (
        <div className="h-10 animate-pulse rounded-lg bg-muted" />
      ) : menu ? (
        <MenuContents menu={menu} className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <p className="text-sm">
          Aucun menu pour ce jour : les allergies des enfants ne sont comparées à aucun plat.{' '}
          <Link href="/canteen" className="font-medium underline underline-offset-4">
            Ajouter le menu
          </Link>
        </p>
      )}
    </section>
  );
}
