import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

import { foldName } from '../classes/class-lookup';
import type { ImportColumn, ImportRemark, ImportRow } from './import-types';
import type { Sheet, SheetLine } from './workbook/first-sheet';

/** What to read of a file, and how. */
export interface RowsReader<TRow> {
  columns: ImportColumn[];
  /** One line, by key. A blank cell and a column the file does not have are both missing. */
  rowSchema: z.ZodType<TRow, z.ZodTypeDef, unknown>;
}

export interface RowsRead<TRow> {
  rows: ImportRow<TRow>[];
  errors: ImportRemark[];
  /** Titles nothing is read from: said, rather than dropped in silence. */
  ignoredColumns: string[];
}

/** What a formula shows when it fails, in English and in French. A CSV has it as a text. */
const SPREADSHEET_ERROR =
  /^#(N\/A|REF!|DIV\/0!|VALUE!|VALEUR!|NAME\?|NOM\?|NUM!|NOMBRE!|NULL!|NUL!)$/i;

/** Reads every line under the titles of a file, and says all that is wrong with it. */
export function readRows<TRow>(
  { columns, rowSchema }: RowsReader<TRow>,
  { headers, lines }: Sheet,
): RowsRead<TRow> {
  const { columnAt, ignoredColumns } = matchColumns(columns, headers);
  const labels = new Map(columns.map(({ key, label }) => [key, label]));
  const rows: ImportRow<TRow>[] = [];
  const errors: ImportRemark[] = [];

  for (const line of lines) {
    const problems = cellProblems(line, headers.length, columnAt);
    const read = rowSchema.safeParse(problems.length > 0 ? {} : byKey(line, columnAt));
    if (problems.length === 0 && read.success) {
      rows.push({ row: line.line, data: read.data });
      continue;
    }
    const messages =
      read.success || problems.length > 0
        ? problems
        : read.error.issues.map(({ path, message }) => {
            const label = labels.get(String(path[0]));
            return label ? `${label} : ${message}` : message;
          });
    errors.push({ row: line.line, message: messages.join(' ; ') });
  }
  return { rows, errors, ignoredColumns };
}

/** A title is recognised by its label or its key, whatever the case and the accents. */
function matchColumns(
  columns: readonly ImportColumn[],
  headers: readonly string[],
): { columnAt: (ImportColumn | undefined)[]; ignoredColumns: string[] } {
  const byName = new Map(
    columns.flatMap((column) => [
      [foldName(column.key), column] as const,
      [foldName(column.label), column] as const,
    ]),
  );
  const found = new Set<ImportColumn>();
  const columnAt = headers.map((header) => {
    const column = byName.get(foldName(header));
    if (!column || found.has(column)) return undefined;
    found.add(column);
    return column;
  });

  const missing = columns.filter((column) => column.required && !found.has(column));
  if (missing.length > 0) {
    throw new BadRequestException({
      code: 'IMPORT_COLUMNS_MISSING',
      message: `Colonnes introuvables dans la première ligne du fichier : ${missing.map(({ label }) => label).join(', ')}.`,
    });
  }
  return { columnAt, ignoredColumns: headers.filter((header, at) => header && !columnAt[at]) };
}

/** What makes a line unreadable, before asking what its cells mean. */
function cellProblems(
  { cells }: SheetLine,
  width: number,
  columnAt: readonly (ImportColumn | undefined)[],
): string[] {
  // A separator inside a text shifts all the cells after it: nothing can be trusted.
  if (cells.slice(width).some(Boolean)) {
    return [
      `La ligne a ${cells.length} colonnes au lieu de ${width} : mettez entre guillemets le texte qui contient le séparateur.`,
    ];
  }
  return cells.flatMap((text, at) => {
    const column = columnAt[at];
    if (!column || !SPREADSHEET_ERROR.test(text)) return [];
    return [`${column.label} : « ${text} » est une erreur de votre tableur`];
  });
}

function byKey(
  { cells }: SheetLine,
  columnAt: readonly (ImportColumn | undefined)[],
): Record<string, string> {
  return Object.fromEntries(
    cells.flatMap((text, at) => {
      const column = columnAt[at];
      return column && text ? [[column.key, text] as const] : [];
    }),
  );
}
