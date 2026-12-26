'use client';

import { useTranslations } from 'next-intl';

import type { NavSection } from '@/lib/nav/use-menu';
import { cn } from '@/lib/utils';

import { FOCUS_ON_NIGHT, HOVER_ON_NIGHT } from './on-night';

interface Props {
  sections: NavSection[];
  activeId: string;
  onSelect: (id: string) => void;
}

/** First level of the menu: the domains. */
export function DomainRail({ sections, activeId, onSelect }: Props) {
  const t = useTranslations('shell');
  return (
    <nav
      aria-label={t('domainList')}
      className="flex w-[6.75rem] shrink-0 flex-col gap-1 overflow-y-auto border-e border-night-active px-1.5 py-3"
    >
      {sections.map((s) => {
        const Icon = s.items[0]?.icon;
        const active = s.id === activeId;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-current={active ? 'true' : undefined}
            className={cn(
              'flex min-h-11 flex-col items-center gap-1 rounded-md py-2 text-xs font-medium leading-4',
              FOCUS_ON_NIGHT,
              active ? 'bg-night-active text-on-night' : cn('text-on-night-muted', HOVER_ON_NIGHT),
            )}
          >
            {Icon ? <Icon className="h-6 w-6" aria-hidden="true" /> : null}
            <span className="max-w-full break-words text-center">{s.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
