import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';
import { Link } from '@/i18n/routing';

import { NothingYet, Panel } from './panel';

export interface ToDoItem {
  id: string;
  icon: LucideIcon;
  /** What there is, and how much: « 3 factures en retard ». */
  label: string;
  /** What more there is to know before opening them. */
  detail?: string;
  href: string;
  /** What the button says: « Voir ». */
  cta: string;
  /** Its whole name, for those who do not see what it stands next to: « Voir les factures ». */
  ctaName: string;
  tone: 'danger' | 'warn' | 'info';
}

/** Width of the picture shown when nothing waits, in pixels. */
const NOTHING_PICTURE_WIDTH = 88;

const TONE: Record<ToDoItem['tone'], string> = {
  danger: 'bg-red-50 text-red-700',
  warn: 'bg-amber-50 text-amber-700',
  info: 'bg-sky-50 text-sky-700',
};

/** What waits for the person who opens the page, before the figures. */
export function ToDoPanel({ items }: { items: ToDoItem[] }) {
  const t = useTranslations('home.toDo');
  return (
    <Panel title={t('title')}>
      {items.length === 0 ? (
        <div className="flex items-center gap-4">
          <Illustration name="rien-a-traiter" width={NOTHING_PICTURE_WIDTH} className="shrink-0" />
          <NothingYet>{t('nothing')}</NothingYet>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map(({ id, icon: Icon, label, detail, href, cta, ctaName, tone }) => (
            <li
              key={id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONE[tone]}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-900">{label}</p>
                {detail ? <p className="truncate text-xs text-ink-500">{detail}</p> : null}
              </div>
              <Link
                href={href}
                aria-label={ctaName}
                className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {cta}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
