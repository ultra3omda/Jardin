import ExcelJS from 'exceljs';

import { MAX_IMPORT_CELLS } from '../import-limits';
import { TooHeavyError } from './too-heavy.error';
import { UnreadableCellsError } from './unreadable-cells.error';

/** A line that holds something, numbered as the spreadsheet does. */
export interface SheetLine {
  line: number;
  /** In the order of the headers. */
  cells: string[];
}

export interface Sheet {
  headers: string[];
  lines: SheetLine[];
}

/**
 * Several times what the longest list allowed holds, its titles counted on each
 * line. A text that every line shows is written once in the file, and as many
 * times as there are lines in the answer.
 */
const MAX_CHARACTERS = 4_000_000;

/** What is around the cells says nothing more, and can make the reading endless. */
const NOT_READ = [
  'cols',
  'conditionalFormatting',
  'dataValidations',
  'drawing',
  'extLst',
  'picture',
];

/**
 * Excel counts the days from 1900, or from 1904. An hour typed alone is a part of
 * the day before the first one, so nothing older than this is a day.
 */
const FIRST_YEAR_OF_DAYS = 1905;
const MINUTE_MS = 60_000;

/**
 * The lines of the first sheet that hold something, under the headers of its
 * first line. Stops after `maxLines` and one more, which tells there are others.
 * A cell in error is no blank cell: it is an {@link UnreadableCellsError}.
 */
export async function readFirstSheet(file: Buffer, maxLines: number): Promise<Sheet> {
  const workbook = new ExcelJS.Workbook();
  // The library takes a Node buffer, whatever its types say.
  await workbook.xlsx.load(file as unknown as ArrayBuffer, { ignoreNodes: NOT_READ });
  const [sheet] = workbook.worksheets;
  if (!sheet) return { headers: [], lines: [] };

  const unreadable: string[] = [];
  const read = (cell: ExcelJS.Cell): string => {
    const text = textOf(cell.value);
    if (text === null) unreadable.push(cell.address);
    return text ?? '';
  };

  const titles: Array<{ name: string; column: number }> = [];
  sheet.getRow(1).eachCell((cell, column) => {
    const name = read(cell);
    if (name) titles.push({ name, column });
  });
  const titlesLength = titles.reduce((total, { name }) => total + name.length, 0);

  const lines: SheetLine[] = [];
  let cellsLeft = MAX_IMPORT_CELLS;
  let charactersLeft = MAX_CHARACTERS;
  sheet.eachRow((row, line) => {
    if (line === 1 || lines.length > maxLines) return;
    const cells = titles.map(({ column }) => read(row.getCell(column)));
    if (!cells.some(Boolean)) return;

    cellsLeft -= cells.length;
    charactersLeft -= cells.reduce((total, text) => total + text.length, titlesLength);
    if (cellsLeft < 0 || charactersLeft < 0) throw new TooHeavyError();
    lines.push({ line, cells });
  });
  if (unreadable.length > 0) throw new UnreadableCellsError(unreadable);
  return { headers: titles.map(({ name }) => name), lines };
}

/** The value of a cell as a person reads it, a day being YYYY-MM-DD; `null` for an error. */
function textOf(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return dateText(value);
  if (typeof value !== 'object') return String(value).trim();
  // A formula, a link, or a text written in several styles.
  if ('result' in value) return textOf(value.result);
  if ('text' in value) return textOf(value.text);
  if ('richText' in value)
    return value.richText
      .map(({ text }) => text)
      .join('')
      .trim();
  return 'error' in value ? null : '';
}

function dateText(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null;
  if (date.getUTCFullYear() >= FIRST_YEAR_OF_DAYS) return date.toISOString().slice(0, 10);
  // Written as a fraction of a day, an hour may lack a few milliseconds.
  const minute = new Date(Math.round(date.getTime() / MINUTE_MS) * MINUTE_MS);
  return minute.toISOString().slice(11, 16);
}
