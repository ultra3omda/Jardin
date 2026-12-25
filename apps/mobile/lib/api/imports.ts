import { useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';

import { currentLanguage } from '@/lib/i18n';
import { fetchApi, fetchApiBlob } from './client';

/**
 * Lists sent as files. Everything the API says of a file, from the names of the lists to what is
 * wrong with a line, is in the language it is asked for.
 */

/** A file of several hundred pupils takes longer than an ordinary call. */
const IMPORT_TIMEOUT_MS = 120_000;

export const ACCEPTED_FILES =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type ModelFormat = 'xlsx' | 'csv';

export interface ImportList {
  id: string;
  label: string;
  /** The most lines a file may hold. */
  maxRows: number;
}

/** Something to say about a line, numbered as in the spreadsheet. */
export interface ImportRemark {
  row: number;
  message: string;
}

export interface NewAccount {
  email: string;
  firstName: string;
  lastName: string;
  /** Given once, in the answer to the import. */
  tempPassword: string;
}

export interface ImportResult {
  entity: string;
  dryRun: boolean;
  total: number;
  /** Lines nothing is wrong with. */
  valid: number;
  /** Among them, those that add or change something. */
  toImport: number;
  imported: number;
  /** Lines to correct: while there is one, nothing is written. */
  errors: ImportRemark[];
  notices: ImportRemark[];
  /** Columns of the file that nothing is read from. */
  ignoredColumns: string[];
  /** People of the list who get no account, and why. Only for a list of people, as `accounts`. */
  skipped?: ImportRemark[];
  accounts?: NewAccount[];
}

/** Whether a file can be chosen: only from the app opened in a browser, for now. */
export const canSendFiles = (): boolean => Platform.OS === 'web';

export function useImportLists() {
  // Asked again once the language has changed: the lists are named in it.
  useTranslation();
  const language = currentLanguage();
  return useQuery({
    queryKey: ['imports', 'lists', language],
    queryFn: () => fetchApi<ImportList[]>(`/api/imports/entities?locale=${language}`),
    enabled: canSendFiles(),
  });
}

/** An empty file with the columns of a list and an example, to fill in. */
export const fetchImportModel = (listId: string, format: ModelFormat): Promise<Blob> =>
  fetchApiBlob(`/api/imports/${listId}/template?format=${format}&locale=${currentLanguage()}`);

/** Says what would become of a file (`dryRun`), or imports it. */
export function runImport(listId: string, file: File, dryRun: boolean): Promise<ImportResult> {
  const form = new FormData();
  form.append('file', file);
  return fetchApi<ImportResult>(
    `/api/imports/${listId}?dryRun=${dryRun}&locale=${currentLanguage()}`,
    {
      method: 'POST',
      body: form,
      timeoutMs: IMPORT_TIMEOUT_MS,
    },
  );
}
