'use client';

import { useTranslations } from 'next-intl';

import { FileReport } from '@/components/imports/file-report';
import type { FileLine } from '@/components/imports/lines-table';
import type { ImportRemark, ImportResult } from '@/lib/api/imports';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats } from '@/lib/i18n/use-formats';

type Texts = TextsOf<'imports'>;

interface Props {
  report: ImportResult;
  isImporting: boolean;
  onImport: () => void;
}

/** What the lines of a list become. The server only speaks of those there is something to say of. */
export function ImportReport({ report, isImporting, onImport }: Props) {
  const t = useTranslations('imports');
  const { list } = useFormats();
  const { dryRun, errors, toImport, imported, ignoredColumns } = report;
  const isDone = !dryRun && errors.length === 0;
  const canImport = dryRun && errors.length === 0 && toImport > 0;
  return (
    <FileReport
      title={isDone ? t('done', { count: imported }) : list(whatIsInIt(report, t))}
      advice={isDone ? undefined : adviceOn(report, t)}
      ignoredColumns={ignoredColumns}
      confirm={
        canImport
          ? {
              label: t('confirm', { count: toImport }),
              isRunning: isImporting,
              onConfirm: onImport,
            }
          : undefined
      }
      lines={linesOf(report, t)}
    />
  );
}

/** How many lines to correct, to import, and how many the school already has. */
function whatIsInIt({ errors, toImport, valid }: ImportResult, t: Texts): string[] {
  const known = valid - toImport;
  return [
    errors.length > 0 ? t('toCorrect', { count: errors.length }) : '',
    toImport > 0 ? t('toImport', { count: toImport }) : '',
    known > 0 ? t('known', { count: known }) : '',
  ].filter(Boolean);
}

function adviceOn({ errors, notices, toImport }: ImportResult, t: Texts): string {
  if (errors.length > 0) return t('correctFirst');
  if (toImport === 0) return t('allKnown');
  return notices.length > 0 ? t('checkFirst') : t('nothingSaved');
}

function linesOf({ errors, notices, skipped = [] }: ImportResult, t: Texts): FileLine[] {
  const saying =
    (result: string, isWrong = false) =>
    ({ row, message }: ImportRemark): FileLine => ({ row, result, isWrong, remarks: [message] });
  return [
    ...errors.map(saying(t('verdicts.error'), true)),
    ...notices.map(saying(t('verdicts.notice'))),
    ...skipped.map(saying(t('verdicts.leftAside'))),
  ];
}
