'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, type ReactNode } from 'react';

import { LinkTabs, type LinkTab } from '@/components/ui/link-tabs';
import { PageHeader } from '@/components/ui/page-header';
import { PagePartProvider } from '@/components/ui/page-part';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { currentPage } from '@/lib/nav/current-page';

const MENUS = '/canteen';
const DIETS = '/canteen?tab=diets';

/** The title of the canteen and its pages, above the one that is open. */
export function CanteenPages({ children }: { children: ReactNode }) {
  const t = useTranslations('canteen');
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} />
      <Suspense>
        <Pages />
      </Suspense>
      <PagePartProvider value>{children}</PagePartProvider>
    </div>
  );
}

function Pages() {
  const t = useTranslations('canteen');
  const role = useAuthStore((s) => s.user?.role);
  const pathname = usePathname() ?? '';
  const isOnDiets = useSearchParams()?.get('tab') === 'diets';
  // The families read the menus and the diets; the rest is the work of the kitchen and the office.
  const isOffice = role === 'SCHOOL_ADMIN' || role === 'STAFF';
  const ofTheOffice = (href: string, label: string): LinkTab[] =>
    isOffice ? [{ href, label }] : [];
  const tabs: LinkTab[] = [
    { href: MENUS, label: t('tabs.menus') },
    ...ofTheOffice('/canteen/reservations', t('tabs.reservations')),
    ...ofTheOffice('/canteen/dishes', t('tabs.dishes')),
    { href: DIETS, label: t('tabs.diets') },
    ...ofTheOffice('/canteen/stats', t('tabs.stats')),
  ];
  const open = currentPage([{ items: tabs }], pathname)?.item.href;
  return (
    <LinkTabs
      label={t('title')}
      tabs={tabs}
      current={open === MENUS && isOnDiets ? DIETS : (open ?? MENUS)}
    />
  );
}
