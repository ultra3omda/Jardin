'use client';

import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import type { NavSection } from '@/lib/nav/use-menu';
import { cn } from '@/lib/utils';
import type { PageId } from '@/lib/nav/icons';

import { FOCUS_ON_NIGHT, HOVER_ON_NIGHT } from './on-night';

/** The first screen keeps the name of its domain, « Accueil »: that is where everybody starts. */
const FIRST_SCREEN: PageId = 'dashboard';

interface Props {
  sections: NavSection[];
  activeId: string;
  onSelect: (id: string) => void;
  /** The list of pages that a domain shows. */
  panelId?: string;
  /** Once a domain of one page has led to it: the menu of a phone goes away. */
  onNavigate?: () => void;
}

/**
 * First level of the menu: the domains. One that holds a single page leads straight to it, under
 * the name of that page: « Mes factures » says more than « Finance ». The others show their pages.
 */
export function DomainRail({ sections, activeId, onSelect, panelId, onNavigate }: Props) {
  const t = useTranslations('shell');
  return (
    <nav
      aria-label={t('domainList')}
      className="flex w-[6.75rem] shrink-0 flex-col gap-1 overflow-y-auto border-e border-night-active px-1.5 py-3"
    >
      {sections.map((section) => {
        const { id, label, items } = section;
        const Icon = items[0]?.icon;
        const active = id === activeId;
        const look = cn(
          'flex min-h-11 flex-col items-center gap-1 rounded-md py-2 text-xs font-medium leading-4',
          FOCUS_ON_NIGHT,
          active ? 'bg-night-active text-on-night' : cn('text-on-night-muted', HOVER_ON_NIGHT),
        );
        const onlyPage = items.length === 1 ? items[0] : undefined;
        const name = onlyPage && onlyPage.id !== FIRST_SCREEN ? onlyPage.label : label;
        const content = (
          <>
            {Icon ? <Icon className="h-6 w-6" aria-hidden="true" /> : null}
            <span className="max-w-full break-words text-center">{name}</span>
          </>
        );
        return onlyPage ? (
          <Link
            key={id}
            href={onlyPage.href}
            onClick={onNavigate}
            aria-current={active ? 'true' : undefined}
            className={look}
          >
            {content}
          </Link>
        ) : (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            aria-expanded={active}
            aria-controls={active ? panelId : undefined}
            aria-current={active ? 'true' : undefined}
            className={look}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}
