'use client';

import type { StatusRole } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { StatusMark } from '@/components/ui/status-chip';
import { Link } from '@/i18n/routing';

import { NothingYet, Panel } from './panel';

export interface ToDoItem {
  id: string;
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
/** No more lines than can be read at a glance: the gravest come first. */
export const MAX_LINES = 5;
/** The lines arrive one after the other, this far apart (MASTER.md § 8.4). */
export const LINE_GAP_MS = 40;

/** What each tone means among the six statuses. */
const MEANING: Record<ToDoItem['tone'], StatusRole> = {
  danger: 'negative',
  warn: 'caution',
  info: 'info',
};

/** Whether the first screen was already shown since the page was loaded. */
let hasEntered = false;

/**
 * The one orchestrated entrance of the app: at the first display only, and never for those who
 * asked for less motion (the class is `motion-safe`).
 */
function useFirstEntrance(): boolean {
  const [isEntering] = useState(() => !hasEntered);
  useEffect(() => {
    hasEntered = true;
  }, []);
  return isEntering;
}

interface Props {
  items: ToDoItem[];
  /** « À faire » for a parent; « À traiter aujourd'hui » unless told otherwise. */
  title?: string;
}

/** What waits for the person who opens the page: the only card of the first screen. */
export function ToDoPanel({ items, title }: Props) {
  const t = useTranslations('home.toDo');
  const isEntering = useFirstEntrance();
  return (
    <Panel title={title ?? t('title')} isCard>
      {items.length === 0 ? (
        <div className="flex items-center gap-4">
          <Illustration name="rien-a-traiter" width={NOTHING_PICTURE_WIDTH} className="shrink-0" />
          <NothingYet>{t('nothing')}</NothingYet>
        </div>
      ) : (
        <ul className="divide-y divide-hairline">
          {items
            .slice(0, MAX_LINES)
            .map(({ id, label, detail, href, cta, ctaName, tone }, index) => (
              <li
                key={id}
                style={isEntering ? { animationDelay: `${index * LINE_GAP_MS}ms` } : undefined}
                className={`flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0 ${isEntering ? 'motion-safe:animate-line-in' : ''}`}
              >
                <StatusMark role={MEANING[tone]} />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-base font-semibold leading-6 text-foreground">
                    {label}
                  </p>
                  {detail ? (
                    <p className="break-words text-sm leading-5 tabular-nums text-muted-foreground">
                      {detail}
                    </p>
                  ) : null}
                </div>
                <Button asChild variant="outline" className="shrink-0">
                  <Link href={href} aria-label={ctaName}>
                    {cta}
                  </Link>
                </Button>
              </li>
            ))}
        </ul>
      )}
    </Panel>
  );
}
