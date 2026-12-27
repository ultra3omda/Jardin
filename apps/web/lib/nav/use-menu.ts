'use client';

import { useMemo } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { DomainId } from './domain-looks';
import type { PageId } from './icons';
import { getNavForUser } from './menu';

export interface NavItem {
  id: PageId;
  label: string;
  href: string;
  /** The subject it stands under in its domain. */
  group?: string;
  /** Reached by the tabs of this page rather than from the menu. */
  under?: PageId;
}

export interface NavSection {
  id: DomainId;
  label: string;
  items: NavItem[];
}

/** The menu of the person signed in, in the language of the page and in the words of the school. */
export function useMenu(): NavSection[] {
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const t = useSchoolTexts('shell');

  return useMemo(() => {
    const menu = user ? getNavForUser(user, tenant) : [];
    return menu.map(({ id, name, items }) => ({
      id,
      label: t(`domains.${name}`),
      items: items.map((page) => ({
        id: page.id,
        label: t(`pages.${page.name}`),
        href: page.href,
        group: page.group && t(`groups.${page.group}`),
        under: page.under,
      })),
    }));
  }, [user, tenant, t]);
}
