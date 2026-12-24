'use client';

import { useTranslations } from 'next-intl';

import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

export interface FileLine {
  /** As the spreadsheet numbers it, its titles being line 1. */
  row: number;
  /** Who the line is about, where the server says it. */
  name?: string;
  result: string;
  isWrong: boolean;
  remarks: string[];
}

/** Lines to correct first, then those with a remark, then the others, as they come in the file. */
const rankOf = ({ isWrong, remarks }: FileLine) => (isWrong ? 0 : remarks.length > 0 ? 1 : 2);

export function LinesTable({ lines }: { lines: FileLine[] }) {
  const t = useTranslations('imports');
  const tFields = useSchoolTexts('fields');
  if (lines.length === 0) return null;
  const hasNames = lines.some(({ name }) => name !== undefined);
  const columns = [t('line'), hasNames && tFields('name'), t('result'), t('remarks')];
  const sorted = [...lines].sort((a, b) => rankOf(a) - rankOf(b) || a.row - b.row);
  return (
    <div
      className="relative max-h-96 overflow-auto rounded border"
      tabIndex={0}
      role="group"
      aria-label={t('perLine')}
    >
      <table className="min-w-full text-sm" aria-label={t('perLine')}>
        <thead className="sticky top-0 bg-muted">
          <tr>
            {columns.filter(Boolean).map((title) => (
              <th
                key={String(title)}
                scope="col"
                className="px-3 py-2 text-start text-xs font-semibold text-muted-foreground"
              >
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {sorted.map(({ row, name, result, isWrong, remarks }) => (
            <tr key={`${row} ${remarks.join(' ')}`}>
              <td className="px-3 py-2 tabular-nums">{row}</td>
              {hasNames && <td className="px-3 py-2 font-medium">{name}</td>}
              <td
                className={cn(
                  'whitespace-nowrap px-3 py-2',
                  isWrong && 'font-medium text-destructive',
                )}
              >
                {result}
              </td>
              <td className="space-y-1 px-3 py-2">
                {remarks.map((remark) => (
                  <p key={remark}>{remark}</p>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
