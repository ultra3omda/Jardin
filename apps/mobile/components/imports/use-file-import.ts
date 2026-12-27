import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import { ACCEPTED_FILES, runImport, type ImportResult } from '@/lib/api/imports';
import { chooseFile } from '@/lib/api/pick-and-upload';

export interface FileImport {
  /** What the server says of the file; `null` until it has answered. */
  report: ImportResult | null;
  error: Error | null;
  /** The file is being read. */
  isChecking: boolean;
  /** Its lines are being written. */
  isImporting: boolean;
  choose: () => void;
  confirm: () => void;
  forget: () => void;
}

/**
 * Choosing a file checks it and writes nothing: the person reads what would become of every line,
 * then imports it, whole or not at all.
 */
export function useFileImport(listId: string): FileImport {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);

  const sending = useMutation({
    mutationFn: ({ sent, dryRun }: { sent: File; dryRun: boolean }) =>
      runImport(listId, sent, dryRun),
    onSuccess: ({ imported }) => {
      if (imported === 0) return;
      haptic('success');
      // Any screen of the school may show what was just added.
      void queryClient.invalidateQueries();
    },
  });
  // `onSuccess` of a call only runs for the last one: the answer about a file that was replaced
  // while it was being read is not shown.
  const submit = (sent: File, dryRun: boolean) =>
    sending.mutate({ sent, dryRun }, { onSuccess: setReport });
  const isTrial = sending.variables?.dryRun === true;

  return {
    report,
    error: sending.error,
    isChecking: sending.isPending && isTrial,
    isImporting: sending.isPending && !isTrial,
    choose: () => {
      void chooseFile(ACCEPTED_FILES).then((chosen) => {
        if (!chosen) return;
        setFile(chosen);
        setReport(null);
        submit(chosen, true);
      });
    },
    confirm: () => {
      if (file) submit(file, false);
    },
    forget: () => {
      setFile(null);
      setReport(null);
      sending.reset();
    },
  };
}
