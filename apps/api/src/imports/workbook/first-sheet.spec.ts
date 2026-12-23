import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { readFirstSheet } from './first-sheet';

const MAX_LINES = 10;
const CLOCK = 'hh:mm';
const DAY = 'dd/mm/yyyy';

interface FormattedCell {
  value: ExcelJS.CellValue;
  format: string;
}

const isFormatted = (cell: unknown): cell is FormattedCell =>
  typeof cell === 'object' && cell !== null && 'format' in cell;

async function sheetOf(
  rows: (ExcelJS.CellValue | FormattedCell)[][],
  { date1904 = false } = {},
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.properties.date1904 = date1904;
  const sheet = workbook.addWorksheet('Lignes');
  rows.forEach((cells, row) =>
    cells.forEach((cell, column) => {
      const target = sheet.getCell(row + 1, column + 1);
      target.value = isFormatted(cell) ? cell.value : cell;
      if (isFormatted(cell)) target.numFmt = cell.format;
    }),
  );
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const cellsOf = async (file: Buffer) =>
  (await readFirstSheet(file, MAX_LINES)).lines.map(({ cells }) => cells);

/** An hour typed alone: Excel puts it on the day before the first one it counts. */
const at = (hours: number, minutes: number, seconds = 0) =>
  new Date(Date.UTC(1899, 11, 30, hours, minutes, seconds));

describe('readFirstSheet', () => {
  it('reads an hour as the clock shows it, and a day as a day', async () => {
    const file = await sheetOf([
      ['Départ', 'Retour', 'Rentrée', 'Calculé'],
      [
        { value: at(7, 30), format: CLOCK },
        { value: at(16, 19, 59.6), format: CLOCK },
        { value: new Date('2026-09-15T00:00:00.000Z'), format: DAY },
        { value: { formula: 'A2+1/48', result: at(8, 0) }, format: CLOCK },
      ],
    ]);

    expect(await cellsOf(file)).toEqual([['07:30', '16:20', '2026-09-15', '08:00']]);
  });

  it('reads the same hours in a workbook that counts from 1904', async () => {
    const file = await sheetOf(
      [['Départ'], [{ value: new Date(Date.UTC(1904, 0, 1, 7, 30)), format: CLOCK }]],
      { date1904: true },
    );

    expect(await cellsOf(file)).toEqual([['07:30']]);
  });

  it('numbers the lines as the spreadsheet does, whatever is left blank between them', async () => {
    const file = await sheetOf([['Nom'], ['Lina'], [], [], ['Adam']]);

    expect(await readFirstSheet(file, MAX_LINES)).toEqual({
      headers: ['Nom'],
      lines: [
        { line: 2, cells: ['Lina'] },
        { line: 5, cells: ['Adam'] },
      ],
    });
  });

  it('keeps two columns of the same name apart', async () => {
    const file = await sheetOf([
      ['Nom', 'Nom'],
      ['Ben Ali', 'Trabelsi'],
    ]);

    expect(await readFirstSheet(file, MAX_LINES)).toEqual({
      headers: ['Nom', 'Nom'],
      lines: [{ line: 2, cells: ['Ben Ali', 'Trabelsi'] }],
    });
  });

  it('names the cells whose content cannot be read, instead of taking them for blank', async () => {
    const file = await sheetOf([
      ['Élève', 'Allergies', 'Depuis'],
      ['Lina', { error: '#N/A' }, null],
      ['Adam', { formula: 'VLOOKUP(A3,X:Y,2)', result: { error: '#REF!' } }, null],
      // The library makes a day of whatever a formula gives in a cell set to show days.
      ['Nour', 'Lait', { value: { formula: 'T("x")', result: 'x' }, format: DAY }],
    ]);

    await expect(readFirstSheet(file, MAX_LINES)).rejects.toMatchObject({
      cells: ['B2', 'B3', 'C4'],
    });
  });

  it('does not look at a cell under no title', async () => {
    const file = await sheetOf([['Nom'], ['Lina', { error: '#N/A' }]]);

    expect(await cellsOf(file)).toEqual([['Lina']]);
  });
});
