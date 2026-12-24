'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { FileButton } from '@/components/students/file-button';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import {
  downloadImportTemplate,
  type ImportEntity,
  type ImportResult,
  listImportEntities,
  runImport,
} from '@/lib/api/imports';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

import { ImportReport } from './import-report';

const ACCEPTED =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The lists this person may import. */
export function ImportsClient() {
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data, error, refetch } = useQuery({
    queryKey: ['imports', 'entities'],
    queryFn: () => listImportEntities(requireToken(accessToken)),
    enabled: !!accessToken,
  });

  if (error) return <ErrorRetry message={errorText(error)} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-52 w-full rounded-lg" />;
  return <ImportForm lists={data} />;
}

/**
 * Choosing a file checks it and writes nothing: the person reads what would become of the lines,
 * then imports them, all or none.
 */
function ImportForm({ lists }: { lists: ImportEntity[] }) {
  const errorText = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [listId, setListId] = useState(lists[0]?.id ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const maxRows = lists.find(({ id }) => id === listId)?.maxRows ?? 0;

  const send = useMutation({
    mutationFn: ({ sent, dryRun }: { sent: File; dryRun: boolean }) =>
      runImport(requireToken(accessToken), listId, sent, dryRun),
    onSuccess: (answer) => {
      setReport(answer);
      // Any screen of the school may show what was just added.
      if (answer.imported > 0) void queryClient.invalidateQueries();
    },
  });

  function chooseList(id: string) {
    setListId(id);
    setFile(null);
    setReport(null);
    send.reset();
  }

  function chooseFile(chosen: File) {
    setFile(chosen);
    setReport(null);
    send.mutate({ sent: chosen, dryRun: true });
  }

  const download = (format: 'xlsx' | 'csv') =>
    downloadImportTemplate(requireToken(accessToken), listId, format).catch((error: unknown) =>
      toast.error(errorText(error)),
    );

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border bg-card p-6">
        <FormField label="Liste à importer">
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={listId}
            disabled={send.isPending}
            onChange={(event) => chooseList(event.target.value)}
          >
            {lists.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        <p className="text-sm text-muted-foreground">
          Un fichier Excel ou CSV, jusqu’à {maxRows.toLocaleString('fr-FR')} lignes. Le modèle
          contient les colonnes attendues et une ligne d’exemple, à remplacer par les vôtres.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <FileButton accept={ACCEPTED} onChoose={chooseFile} disabled={send.isPending}>
            Choisir le fichier
          </FileButton>
          <Button type="button" variant="ghost" size="sm" onClick={() => void download('xlsx')}>
            Modèle Excel
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void download('csv')}>
            Modèle CSV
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
          onImport={() => send.mutate({ sent: file, dryRun: false })}
        />
      )}
    </div>
  );
}
