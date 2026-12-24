'use client';

import { useTranslations } from 'next-intl';

import { FileReport } from '@/components/imports/file-report';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { BulkImportResponse } from '@/lib/api/students';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

type Texts = TextsOf<'students.import'>;

interface Props {
  report: BulkImportResponse;
  isImporting: boolean;
  onImport: () => void;
}

/** What becomes of every pupil of the file, by name. */
export function ImportReport({ report, isImporting, onImport }: Props) {
  const t = useSchoolTexts('students.import');
  const tImports = useTranslations('imports');
  const { list } = useFormats();
  const { dryRun, errors, valid, imported, rows, ignoredColumns } = report;
  const isDone = !dryRun && errors.length === 0;
  const canImport = dryRun && errors.length === 0 && valid > 0;
  const toCorrect = errors.length > 0 ? [tImports('toCorrect', { count: errors.length })] : [];
  return (
    <FileReport
      title={
        isDone ? t('done', { count: imported }) : list([...toCorrect, ...whoIsInIt(report, t)])
      }
      advice={isDone ? t('whatIsLeft') : adviceOn(report, t, tImports)}
      ignoredColumns={ignoredColumns}
      confirm={
        canImport
          ? { label: t('confirm', { count: valid }), isRunning: isImporting, onConfirm: onImport }
          : undefined
      }
      lines={rows.map(({ row, name, verdict, messages }) => ({
        row,
        name,
        result: t(`verdicts.${verdict}`),
        isWrong: verdict === 'error',
        remarks: messages,
      }))}
    >
      {isDone && (
        <Button asChild size="sm">
          <Link href="/students">{t('seeList')}</Link>
        </Button>
      )}
    </FileReport>
  );
}

/** How many pupils to enrol, how many already there. */
function whoIsInIt({ valid, known }: BulkImportResponse, t: Texts): string[] {
  return [
    valid > 0 ? t('toEnrol', { count: valid }) : '',
    known > 0 ? t('known', { count: known }) : '',
  ].filter(Boolean);
}

function adviceOn(
  { errors, valid }: BulkImportResponse,
  t: Texts,
  tImports: TextsOf<'imports'>,
): string {
  if (errors.length > 0) return tImports('correctFirst');
  return valid > 0 ? tImports('checkFirst') : t('allKnown');
}
