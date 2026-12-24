'use client';

import type { UserRole } from '@/lib/auth/types';

import { apiBlob, apiGet, apiUpload } from './http';

const BASE = '/api/imports';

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

/** Somebody of the list who already has an account, or is there twice. */
export interface SkippedPerson {
  row: number;
  email: string;
  reason: 'DUPLICATE_ROW' | 'EMAIL_ALREADY_USED' | 'ACCOUNT_DEACTIVATED';
  role?: UserRole;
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
  /** Only for a list of people. */
  skipped?: SkippedPerson[];
  accounts?: NewAccount[];
}

export const listImportEntities = (token: string) =>
  apiGet<ImportEntity[]>(`${BASE}/entities`, token);

/** Trigger a browser download of an entity's template (.xlsx or .csv). */
export async function downloadImportTemplate(
  token: string,
  entityId: string,
  format: 'xlsx' | 'csv',
): Promise<void> {
  const blob = await apiBlob(`${BASE}/${entityId}/template?format=${format}`, token);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `modele-${entityId}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function runImport(
  token: string,
  entityId: string,
  file: File,
  dryRun: boolean,
): Promise<ImportResult> {
  const form = new FormData();
  form.append('file', file);
  return apiUpload(`${BASE}/${entityId}?dryRun=${dryRun}`, token, form);
}
