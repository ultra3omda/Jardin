'use client';

import { useTranslations } from 'next-intl';

import type { NavSection } from '@/lib/nav/use-menu';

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
      className="flex w-[104px] shrink-0 flex-col gap-1 overflow-y-auto border-e border-white/5 py-3"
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
            className={`mx-1.5 flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] ${
              active ? 'bg-white/10 text-white' : 'text-[#c8cdd6] hover:bg-white/5 hover:text-white'
            }`}
          >
            {Icon ? <Icon className="h-5 w-5" aria-hidden="true" /> : null}
            <span className="text-center leading-tight">{s.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
