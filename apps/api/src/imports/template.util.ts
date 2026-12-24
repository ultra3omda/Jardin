import ExcelJS from 'exceljs';

import type { NamedColumn } from './named-columns';
import type { ImportTexts } from './texts';

const NARROWEST_COLUMN = 14;

/** A model to fill in: the titles with an example, then a sheet that says what each one expects. */
export async function buildXlsxTemplate(
  name: string,
  columns: NamedColumn[],
  { help, isRightToLeft }: ImportTexts,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Klasso';
  const views = [{ rightToLeft: isRightToLeft }];

  const sheet = workbook.addWorksheet(name, { views });
  sheet.columns = columns.map(({ key, label }) => ({
    header: label,
    key,
    width: Math.max(NARROWEST_COLUMN, label.length + 2),
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFEFE7DD' },
  };
  sheet.addRow(Object.fromEntries(columns.map(({ key, example }) => [key, example])));

  const explained = workbook.addWorksheet(help.sheet, { views });
  explained.columns = [
    { header: help.column, key: 'label', width: 24 },
    { header: help.required, key: 'required', width: 14 },
    { header: help.expected, key: 'hint', width: 60 },
  ];
  explained.getRow(1).font = { bold: true };
  for (const { label, required, hint = '' } of columns) {
    explained.addRow({ label, required: required ? help.yes : help.no, hint });
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Without it, Excel takes the file for Windows text and shows « PrÃ©nom ». */
const BYTE_ORDER_MARK = '\uFEFF';
/** What a French Excel separates its columns with. Any other spreadsheet asks, or finds out. */
const SEPARATOR = ';';

/** The same as a CSV: the titles, then an example. */
export function buildCsvTemplate(columns: NamedColumn[]): string {
  const cell = (text: string): string =>
    /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  const line = (cells: string[]): string => `${cells.map(cell).join(SEPARATOR)}\r\n`;
  return (
    BYTE_ORDER_MARK +
    line(columns.map(({ label }) => label)) +
    line(columns.map(({ example }) => example))
  );
}
