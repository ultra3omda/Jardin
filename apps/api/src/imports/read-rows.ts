import type { z } from 'zod';

import { foldName } from '../classes/class-lookup';
import { CellReader } from './cell-reader';
import type { ImportRemark, ImportRow } from './import-types';
import type { NamedColumn } from './named-columns';
import { refusal } from './refusal';
import type { ImportTexts } from './texts';
import type { Sheet, SheetLine } from './workbook/first-sheet';

/** The cells of a line, by key. A blank one is missing, like a column the file does not have. */
type TypedCells = Record<string, string>;

export type RowSchema<TRow> = (read: CellReader) => z.ZodType<TRow, z.ZodTypeDef, unknown>;

/** What to read of a file, and how. */
export interface RowsReader<TRow> {
  columns: NamedColumn[];
  rowSchema: RowSchema<TRow>;
}

interface FileRead {
  /** Titles nothing is read from: said, rather than dropped in silence. */
  ignoredColumns: string[];
  /** What the file calls a column: that is where people look for it. */
  titleOf: (key: string) => string;
}

/** A line of the file: what is read of it, or all that is wrong with it. */
export type ReadLine<TRow> = { row: number; typed: TypedCells } & (
  | { data: TRow }
  | { problems: string[] }
);

export interface RowsRead<TRow> extends FileRead {
  rows: ImportRow<TRow>[];
  errors: ImportRemark[];
}

/** What a formula shows when it fails, in English and in French. A CSV has it as a text. */
const SPREADSHEET_ERROR =
  /^#(N\/A|REF!|DIV\/0!|VALUE!|VALEUR!|NAME\?|NOM\?|NUM!|NOMBRE!|NULL!|NUL!)$/i;

/** A longer title is not repeated on every line: the one of the model says the same. */
const LONGEST_TITLE = 60;

/** Reads every line under the titles of a file, and says all that is wrong with it. */
export function readLines<TRow>(
  { columns, rowSchema }: RowsReader<TRow>,
  { headers, lines }: Sheet,
  texts: ImportTexts,
): FileRead & { lines: ReadLine<TRow>[] } {
  const { columnAt, ignoredColumns } = matchColumns(columns, headers);
  const titles = titlesOf(columns, columnAt, headers);
  const titleOf = (key: string) => titles.get(key) ?? key;
  const schema = rowSchema(new CellReader(texts));

  const readLine = (line: SheetLine): ReadLine<TRow> => {
    const typed = byKey(line, columnAt);
    const about = { row: line.line, typed };
    const problems = cellProblems(line, { width: headers.length, columnAt, titleOf, texts });
    if (problems.length > 0) return { ...about, problems };
    const read = schema.safeParse(typed);
    if (read.success) return { ...about, data: read.data };
    return {
      ...about,
      problems: read.error.issues.map(({ path: [key], message }) =>
        key === undefined ? message : texts.titled(titleOf(String(key)), message),
      ),
    };
  };
  return { lines: lines.map(readLine), ignoredColumns, titleOf };
}

/** The same, the lines that are read apart from those that are not. */
export function readRows<TRow>(
  reader: RowsReader<TRow>,
  sheet: Sheet,
  texts: ImportTexts,
): RowsRead<TRow> {
  const { lines, ...file } = readLines(reader, sheet, texts);
  return {
    ...file,
    rows: lines.flatMap((line) => ('data' in line ? [{ row: line.row, data: line.data }] : [])),
    errors: lines.flatMap((line) =>
      'problems' in line ? [{ row: line.row, message: line.problems.join(texts.separator) }] : [],
    ),
  };
}

/** The title that the file has for each column, else the one of the model. */
function titlesOf(
  columns: readonly NamedColumn[],
  columnAt: readonly (NamedColumn | undefined)[],
  headers: readonly string[],
): Map<string, string> {
  return new Map(
    columns.map((column) => {
      const typed = headers[columnAt.indexOf(column)];
      return [column.key, typed && typed.length <= LONGEST_TITLE ? typed : column.label];
    }),
  );
}

/** A title is recognised in any language, whatever the case and the accents. */
function matchColumns(
  columns: readonly NamedColumn[],
  headers: readonly string[],
): { columnAt: (NamedColumn | undefined)[]; ignoredColumns: string[] } {
  const byName = new Map(
    columns.flatMap((column) => column.titles.map((title) => [foldName(title), column] as const)),
  );
  const found = new Set<NamedColumn>();
  const columnAt = headers.map((header) => {
    const column = byName.get(foldName(header));
    if (!column || found.has(column)) return undefined;
    found.add(column);
    return column;
  });

  const missing = columns.filter((column) => column.required && !found.has(column));
  if (missing.length > 0) {
    throw refusal('IMPORT_COLUMNS_MISSING', { columns: missing.map(({ label }) => label) });
  }
  return { columnAt, ignoredColumns: headers.filter((header, at) => header && !columnAt[at]) };
}

interface FileContext extends Pick<FileRead, 'titleOf'> {
  width: number;
  columnAt: readonly (NamedColumn | undefined)[];
  texts: ImportTexts;
}

/** What makes a line unreadable, before asking what its cells mean. */
function cellProblems(
  { cells }: SheetLine,
  { width, columnAt, titleOf, texts }: FileContext,
): string[] {
  // A separator inside a text shifts all the cells after it: nothing can be trusted.
  if (cells.slice(width).some(Boolean)) return [texts.line.shifted(cells.length, width)];
  return cells.flatMap((text, at) => {
    const column = columnAt[at];
    if (!column || !SPREADSHEET_ERROR.test(text)) return [];
    return [texts.titled(titleOf(column.key), texts.cell.spreadsheetError(text))];
  });
}

function byKey({ cells }: SheetLine, columnAt: readonly (NamedColumn | undefined)[]): TypedCells {
  return Object.fromEntries(
    cells.flatMap((text, at) => {
      const column = columnAt[at];
      return column && text ? [[column.key, text] as const] : [];
    }),
  );
}
