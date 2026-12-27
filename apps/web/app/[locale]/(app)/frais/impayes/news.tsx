'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { CloseMessage } from '@/components/billing/close-message';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/routing';
import type { Reminders } from '@/lib/api/fees';

export interface NewsLine {
  text: string;
  /** Whom it is about, when the direction has to see to each of them. */
  pupils?: Reminders['outOfReach'];
}

interface Props {
  /** What was done, then what was not, and why. */
  news: readonly NewsLine[];
  onClose: () => void;
}

/** What became of the instalments: it takes time to read, so it stays until it is closed. */
export function News({ news, onClose }: Props) {
  const t = useTranslations('unpaid');
  const box = useRef<HTMLDivElement>(null);
  // The button that led here went with the selection: the focus goes to its answer.
  useEffect(() => box.current?.focus(), [news]);
  if (news.length === 0) return null;
  return (
    <Notice
      ref={box}
      announce="status"
      aria-label={t('result')}
      tabIndex={-1}
      className="outline-none"
      action={<CloseMessage onClose={onClose} />}
    >
      <ul className="min-w-0 space-y-1">
        {news.map(({ text, pupils }) => (
          <li key={text}>
            {text}
            {pupils && <Pupils pupils={pupils} />}
          </li>
        ))}
      </ul>
    </Notice>
  );
}

function Pupils({ pupils }: Required<Pick<NewsLine, 'pupils'>>) {
  const t = useTranslations('common');
  return (
    <ul className="mt-1 flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
      {pupils.map(({ id, name }) => (
        <li key={id}>
          {/* In another tab: the other names would be lost with this page. */}
          <Link
            href={`/students/${id}` as Route}
            target="_blank"
            className="font-medium underline underline-offset-2"
          >
            {name} <span className="sr-only">{t('newTab')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
