'use client';

import { useTranslations } from 'next-intl';

import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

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
  const sorted = [...lines].sort((a, b) => rankOf(a) - rankOf(b) || a.row - b.row);
  return (
    <Table label={t('perLine')} boxClassName="max-h-96">
      <TableHead className="sticky top-0">
        <Th>{t('line')}</Th>
        {hasNames && <Th>{tFields('name')}</Th>}
        <Th>{t('result')}</Th>
        <Th>{t('remarks')}</Th>
      </TableHead>
      <TableBody>
        {sorted.map((line) => (
          <Tr key={`${line.row} ${line.remarks.join(' ')}`}>
            <Td className="tabular-nums">{line.row}</Td>
            {hasNames && <Td className="font-medium text-foreground">{line.name}</Td>}
            <Td className="whitespace-nowrap">
              <Result line={line} />
            </Td>
            <Td className="space-y-1 py-2">
              {line.remarks.map((remark) => (
                <p key={remark}>{remark}</p>
              ))}
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}

/** A line to correct asks for an action; one with a remark is only to be read; the others say it plainly. */
function Result({ line: { result, isWrong, remarks } }: { line: FileLine }) {
  if (isWrong) return <StatusChip role="negative">{result}</StatusChip>;
  if (remarks.length > 0) return <StatusChip role="info">{result}</StatusChip>;
  return <>{result}</>;
}
