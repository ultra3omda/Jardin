'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

interface JournalTableProps {
  label: string;
  /** Without the one of the details, which every journal has. */
  columns: string[];
  children: ReactNode;
}

/** What was done, line by line, each with its details underneath on demand. */
export function JournalTable({ label, columns, children }: JournalTableProps) {
  const t = useTranslations('activityJournal');
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table aria-label={label} className="w-full text-sm">
        <thead>
          <tr className="border-b">
            {[...columns, t('more')].map((column) => (
              <th
                key={column}
                scope="col"
                className="px-3 py-3 text-start font-medium text-muted-foreground sm:px-4"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** On a phone, the day and the time take a line each: the other columns need the room. */
export function JournalDate({ children }: { children: string }) {
  return (
    <span className="block min-w-24 text-muted-foreground sm:whitespace-nowrap">{children}</span>
  );
}

interface JournalRowProps {
  /** What was done and when: tells the details of this line from those of the others. */
  action: string;
  date: string;
  cells: ReactNode[];
  details: ReactNode;
}

export function JournalRow({ action, date, cells, details }: JournalRowProps) {
  const t = useTranslations('activityJournal');
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const name = t('moreOf', { action, date });
  return (
    <>
      <tr className="border-b last:border-0">
        {cells.map((cell, index) => (
          <td key={index} className="px-3 py-3 align-top sm:px-4">
            {cell}
          </td>
        ))}
        <td className="px-1 py-1.5 align-top">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            aria-label={name}
            onClick={() => setIsOpen(!isOpen)}
          >
            {t('more')}
          </Button>
        </td>
      </tr>
      {isOpen && (
        <tr id={detailsId} className="border-b bg-paper-50 last:border-0">
          <td colSpan={cells.length + 1} className="p-4">
            <div role="region" aria-label={name}>
              {details}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
