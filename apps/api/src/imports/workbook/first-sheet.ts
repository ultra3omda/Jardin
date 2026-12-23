import ExcelJS from 'exceljs';

import { MAX_IMPORT_CELLS } from '../import-limits';
import { TooHeavyError } from './too-heavy.error';

/** A line of a table, by header. */
export type Line = Record<string, string>;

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
 * The lines of the first sheet that hold something, under the headers of its
 * first line. Stops after `maxLines` and one more, which tells there are others.
 */
export async function readFirstSheet(file: Buffer, maxLines: number): Promise<Line[]> {
  const workbook = new ExcelJS.Workbook();
  // The library takes a Node buffer, whatever its types say.
  await workbook.xlsx.load(file as unknown as ArrayBuffer, { ignoreNodes: NOT_READ });
  const [sheet] = workbook.worksheets;
  if (!sheet) return [];

  const headers: Array<{ name: string; column: number }> = [];
  sheet.getRow(1).eachCell((cell, column) => {
    const name = textOf(cell.value);
    if (name) headers.push({ name, column });
  });

  const lines: Line[] = [];
  let cellsLeft = MAX_IMPORT_CELLS;
  let charactersLeft = MAX_CHARACTERS;
  sheet.eachRow((row, number) => {
    if (number === 1 || lines.length > maxLines) return;
    const cells = headers.map(({ name, column }) => [name, textOf(row.getCell(column).value)]);
    if (!cells.some(([, value]) => value)) return;

    cellsLeft -= cells.length;
    charactersLeft -= cells.flat().reduce((total, text) => total + text.length, 0);
    if (cellsLeft < 0 || charactersLeft < 0) throw new TooHeavyError();
    lines.push(Object.fromEntries(cells) as Line);
  });
  return lines;
}

/** The value of a cell as a person reads it, but for a date: YYYY-MM-DD. */
function textOf(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== 'object') return String(value).trim();
  // A formula, a link, a text written in several styles, or an error.
  if ('result' in value) return textOf(value.result);
  if ('text' in value) return textOf(value.text);
  if ('richText' in value)
    return value.richText
      .map(({ text }) => text)
      .join('')
      .trim();
  return '';
}
