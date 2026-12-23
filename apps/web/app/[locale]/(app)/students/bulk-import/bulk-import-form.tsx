'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FileButton } from '@/components/students/file-button';
import { Button } from '@/components/ui/button';
import { bulkImportStudents, type BulkImportResponse } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { downloadImportModel } from './import-model';
import { ImportReport } from './import-report';

const ACCEPTED =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * V2 — Import d'élèves. Choosing a file checks it and writes nothing: the direction reads what
 * would become of every line, then imports it, whole or not at all.
 */
export function BulkImportForm() {
  const { student, isKindergarten } = useSchoolTerms();
  const errorText = useErrorMessage();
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
          <p>
            Un fichier Excel ou CSV, une ligne par {student.toLowerCase()}, jusqu’à 1 000 lignes.{' '}
            {isKindergarten ? 'Le groupe' : 'La classe'} s’écrit comme dans Klasso, et le parent par
            l’adresse de son compte.
          </p>
          <p>Pour des noms en arabe, envoyez le fichier Excel lui-même plutôt qu’un CSV.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FileButton accept={ACCEPTED} onChoose={choose}>
            Choisir le fichier
          </FileButton>
          <Button type="button" variant="ghost" size="sm" onClick={downloadImportModel}>
            Télécharger un modèle
          </Button>
        </div>
        {file && !report && send.isPending && (
          <p className="text-sm text-muted-foreground" role="status">
            Lecture de {file.name}…
          </p>
        )}
        {send.error && (
          <p className="text-sm text-destructive" role="alert">
            {errorText(send.error)}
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
