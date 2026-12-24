import type { Locale } from '@/i18n';

import { apiBlob, apiGet, apiUpload } from './http';

/**
 * Lists sent as files. Everything the API says of a file, from the names of the lists to what is
 * wrong with a line, is in the `locale` it is asked for.
 */
const BASE = '/api/imports';

export type ModelFormat = 'xlsx' | 'csv';

export interface ImportEntity {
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

export const listImportEntities = (token: string, locale: Locale) =>
  apiGet<ImportEntity[]>(`${BASE}/entities?locale=${locale}`, token);

/** An empty file with the columns of a list and an example, to fill in. */
export const importModel = (token: string, listId: string, format: ModelFormat, locale: Locale) =>
  apiBlob(`${BASE}/${listId}/template?format=${format}&locale=${locale}`, token);

/** What a file is sent for: to know what would become of it (`dryRun`), or to import it. */
export interface FileSending {
  file: File;
  dryRun: boolean;
  locale: Locale;
}

export function runImport(
  token: string,
  listId: string,
  sending: FileSending,
): Promise<ImportResult> {
  return sendFile(`${BASE}/${listId}`, token, sending);
}

export function sendFile<Report>(
  path: string,
  token: string,
  { file, dryRun, locale }: FileSending,
): Promise<Report> {
  const form = new FormData();
  form.append('file', file);
  return apiUpload(`${path}?dryRun=${dryRun}&locale=${locale}`, token, form);
}
