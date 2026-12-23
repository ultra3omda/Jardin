import type { Prisma, UserRole } from '@prisma/client';

import type { SchoolAccountRole } from '../users/accounts/school-account.roles';
import type { RowsRead } from './read-rows';
import type { Sheet } from './workbook/first-sheet';

/** A single importable column (template header + help + example value). */
export interface ImportColumn {
  /** Machine key — must match the field of the row schema. */
  key: string;
  /** Human header written into the template + shown in the UI. */
  label: string;
  /** Whether the column is required. Drives the template "required" note. */
  required: boolean;
  /** Example value written into the template's sample row. */
  example: string;
  /** Short hint (units, allowed values, format). */
  hint?: string;
}

/** A line of the file, once read. `row` is the number a spreadsheet shows: the titles are line 1. */
export interface ImportRow<TRow> {
  row: number;
  data: TRow;
}

/** Something to say about a line. */
export interface ImportRemark {
  row: number;
  message: string;
}

/** What the audit trail keeps of a written record: ids and names of fields, never their content. */
export interface WrittenRecord extends Prisma.InputJsonObject {
  id: string;
}

export interface ImportContext {
  tenantId: string;
  /** The transaction of the import, or the plain client for a trial run. */
  db: Prisma.TransactionClient;
}

/** What a file would do to the school. Nothing is written before `write` is called. */
export interface FileExamination {
  /** Lines to correct. While there is one, nothing is written at all. */
  errors: ImportRemark[];
  /** What to know before importing: what stays as it is, and what would be lost. */
  notices: ImportRemark[];
  ignoredColumns: string[];
  /** Lines that would add or change something. */
  toImport: number;
  write: () => Promise<WrittenRecord[]>;
}

interface ImportEntityBase {
  /** URL-safe id, e.g. "students", "parents". */
  id: string;
  /** Human label, e.g. "Élèves". */
  label: string;
  /** Roles allowed to import this entity. */
  roles: UserRole[];
  /** Columns (order = template column order). */
  columns: ImportColumn[];
  /** The most lines a file may hold, when it is not `MAX_IMPORT_ROWS`. */
  maxRows?: number;
}

/** What somebody chooses from before sending a file. */
export interface ImportList {
  id: string;
  label: string;
  maxRows: number;
}

/** Records the import writes itself. */
export interface RecordsEntity extends ImportEntityBase {
  kind: 'records';
  /** What the file would do: the trial run and the import ask the same question. */
  examine: (sheet: Sheet, context: ImportContext) => Promise<FileExamination>;
}

export interface PersonRow {
  firstName: string;
  lastName: string;
  email: string;
}

/** People: each one gets an account of that role, through `BulkAccountsService`. */
export interface PeopleEntity extends ImportEntityBase {
  kind: 'people';
  accountRole: SchoolAccountRole;
  read: (sheet: Sheet) => RowsRead<PersonRow>;
}

/** Pupils: `StudentsBulkImportService` does all of it. */
export interface PupilsEntity extends ImportEntityBase {
  kind: 'pupils';
}

/** One importable entity. Adding one = adding it to the registry (no new route). */
export type ImportEntity = RecordsEntity | PeopleEntity | PupilsEntity;

export interface ImportResult {
  entity: string;
  dryRun: boolean;
  /** Lines that hold something. */
  total: number;
  /** Lines nothing is wrong with. */
  valid: number;
  /** Among them, those that add or change something. */
  toImport: number;
  /** What was written: 0 for a trial run, or while a line is wrong. */
  imported: number;
  errors: ImportRemark[];
  notices: ImportRemark[];
  /** Columns of the file that nothing is read from. */
  ignoredColumns: string[];
}
