'use client';

import { useMutation } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useState } from 'react';

import type { FileSending } from '@/lib/api/imports';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

export interface FileImport<Report> {
  file: File | null;
  /** What the server says of the file; `null` until it has answered. */
  report: Report | null;
  error: Error | null;
  isSending: boolean;
  /** The lines are being written. */
  isImporting: boolean;
  choose: (file: File) => void;
  confirm: () => void;
  forget: () => void;
}

/**
 * Choosing a file checks it and writes nothing: the person reads what would become of every line,
 * then imports it, whole or not at all.
 */
export function useFileImport<Report extends { imported: number }>(
  send: (token: string, sending: FileSending) => Promise<Report>,
  onImported: () => void,
): FileImport<Report> {
  const locale = useLocale();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);

  const sending = useMutation({
    mutationFn: (chosen: Omit<FileSending, 'locale'>) =>
      send(requireToken(accessToken), { ...chosen, locale }),
    onSuccess: ({ imported }) => {
      if (imported > 0) onImported();
    },
  });
  // `onSuccess` of a call only runs for the last one: the answer about a file that was replaced
  // while it was being read is not shown.
  const submit = (chosen: File, dryRun: boolean) =>
    sending.mutate({ file: chosen, dryRun }, { onSuccess: setReport });

  return {
    file,
    report,
    error: sending.error,
    isSending: sending.isPending,
    isImporting: sending.isPending && !sending.variables.dryRun,
    choose: (chosen) => {
      setFile(chosen);
      setReport(null);
      submit(chosen, true);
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
