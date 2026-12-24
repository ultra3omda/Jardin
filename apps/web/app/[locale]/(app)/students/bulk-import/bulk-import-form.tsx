'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FileButton } from '@/components/students/file-button';
import { Button } from '@/components/ui/button';
import { bulkImportStudents, type BulkImportResponse } from '@/lib/api/students';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { useImportModel } from './import-model';
import { ImportReport } from './import-report';
import { useImportRefusal } from './use-import-refusal';

const ACCEPTED =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** The API reads no more of a file. */
const MAX_LINES = 1000;

/**
 * V2 — Import d'élèves. Choosing a file checks it and writes nothing: the direction reads what
 * would become of every line, then imports it, whole or not at all.
 */
export function BulkImportForm() {
  const t = useSchoolTexts('students.import');
  const refusalText = useImportRefusal();
  const downloadModel = useImportModel();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<BulkImportResponse | null>(null);

  const send = useMutation({
    mutationFn: ({ sent, dryRun }: { sent: File; dryRun: boolean }) =>
      bulkImportStudents(requireToken(accessToken), sent, dryRun),
    onSuccess: ({ imported }) => {
      if (imported > 0) void queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
  // `onSuccess` of a call only runs for the last one: the answer about a file that was replaced
  // while it was being read is not shown.
  const submit = (sent: File, dryRun: boolean) =>
    send.mutate({ sent, dryRun }, { onSuccess: setReport });

  function choose(chosen: File) {
    setFile(chosen);
    setReport(null);
    submit(chosen, true);
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border bg-card p-6">
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>{t('how', { max: MAX_LINES })}</p>
          <p>{t('arabicNames')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FileButton accept={ACCEPTED} onChoose={choose}>
            {t('choose')}
          </FileButton>
          <Button type="button" variant="ghost" size="sm" onClick={downloadModel}>
            {t('model')}
          </Button>
        </div>
        {file && !report && send.isPending && (
          <p className="text-sm text-muted-foreground" role="status">
            {t('reading', { file: file.name })}
          </p>
        )}
        {send.error && (
          <p className="text-sm text-destructive" role="alert">
            {refusalText(send.error)}
          </p>
        )}
      </section>

      {file && report && (
        <ImportReport
          report={report}
          isImporting={send.isPending}
          onImport={() => submit(file, false)}
        />
      )}
    </div>
  );
}
