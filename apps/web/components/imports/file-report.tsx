'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { useFormats } from '@/lib/i18n/use-formats';

import { type FileLine, LinesTable } from './lines-table';

interface Props {
  title: string;
  /** What to do next. */
  advice?: string;
  ignoredColumns: string[];
  /** The button that writes the lines. Left out while one of them is wrong. */
  confirm?: { label: string; isRunning: boolean; onConfirm: () => void };
  lines: FileLine[];
  children?: ReactNode;
}

/** What the lines of a file become, and the button that makes it so. */
export function FileReport({ title, advice, ignoredColumns, confirm, lines, children }: Props) {
  const t = useTranslations('imports');
  const { list } = useFormats();
  return (
    <Surface asChild className="space-y-4">
      <section>
        <div role="status" className="space-y-1">
          <h2 className="text-lg font-semibold leading-[1.625rem] text-foreground">{title}</h2>
          {advice && <p className="text-sm text-muted-foreground">{advice}</p>}
        </div>
        {ignoredColumns.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t('ignored', { columns: list(ignoredColumns) })}
          </p>
        )}
        {children}
        {confirm && (
          <Button type="button" disabled={confirm.isRunning} onClick={confirm.onConfirm}>
            {confirm.isRunning ? t('running') : confirm.label}
          </Button>
        )}
        <LinesTable lines={lines} />
      </section>
    </Surface>
  );
}
