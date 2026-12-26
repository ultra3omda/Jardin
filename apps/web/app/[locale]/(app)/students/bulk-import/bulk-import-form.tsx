'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Steps } from '@/components/crud/steps';
import { FileSection } from '@/components/imports/file-section';
import { useFileImport } from '@/components/imports/use-file-import';
import { importStudents } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ImportReport } from './import-report';

/** The API reads no more of a file. */
const MAX_LINES = 1000;

/** Pupils sent as a file: the direction reads what would become of every line, then imports it. */
export function BulkImportForm() {
  const t = useSchoolTexts('students.import');
  const tFields = useSchoolTexts('fields');
  const tImports = useTranslations('imports');
  const { number } = useFormats();
  const queryClient = useQueryClient();
  const state = useFileImport(importStudents, () => {
    void queryClient.invalidateQueries({ queryKey: ['students'] });
  });
  const { report, isImporting, confirm } = state;
  // The file to choose, its lines to check, then the import, which is done once nothing is a rehearsal.
  const step = !report ? 0 : report.dryRun || report.errors.length > 0 ? 1 : 2;

  return (
    <div className="space-y-6">
      <Steps
        label={tImports('steps.label')}
        steps={[tImports('steps.choose'), tImports('steps.check'), tImports('steps.confirm')]}
        current={step}
      />
      <FileSection list={{ id: 'students', name: tFields('students') }} state={state}>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>{tImports('how', { max: number(MAX_LINES) })}</p>
          <p>{t('how')}</p>
        </div>
      </FileSection>
      {report && <ImportReport report={report} isImporting={isImporting} onImport={confirm} />}
    </div>
  );
}
