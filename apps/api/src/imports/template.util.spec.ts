import { SUPPORTED_LOCALES } from '@ecole-saas/shared';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { namedColumns } from './named-columns';
import { readImportFile } from './read-import-file';
import { IMPORT_ENTITIES } from './registry';
import { buildCsvTemplate, buildXlsxTemplate } from './template.util';
import { importTexts } from './texts';

const BYTE_ORDER_MARK = '\uFEFF';
/** Reading a workbook starts a process, which takes seconds on a busy computer. */
const WITH_PROCESSES = { timeout: 60_000 };

const subjects = IMPORT_ENTITIES.find(({ id }) => id === 'subjects')!;

async function sheetsOf(xlsx: Buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(xlsx as unknown as ArrayBuffer);
  return workbook.worksheets;
}

describe('the templates to fill in', WITH_PROCESSES, () => {
  it('open in a French Excel with one column per title, and its accents', () => {
    const template = buildCsvTemplate(namedColumns(subjects, importTexts()));

    expect(template.startsWith(`${BYTE_ORDER_MARK}Nom;Code;`)).toBe(true);
  });

  it.each(SUPPORTED_LOCALES)(
    'are read as they were written in %s, a text with the separator in it included',
    async (locale) => {
      const texts = importTexts(locale);
      const columns = namedColumns(subjects, texts);
      const table = {
        headers: columns.map(({ label }) => label),
        lines: [{ line: 2, cells: columns.map(({ example }) => example) }],
      };
      const csv = Buffer.from(buildCsvTemplate(columns));
      const xlsx = await buildXlsxTemplate(texts.lists.subjects.label, columns, texts);

      expect(await readImportFile({ buffer: csv, originalname: 'a.csv' }, 'ecole')).toEqual(table);
      expect(await readImportFile({ buffer: xlsx, originalname: 'a.xlsx' }, 'ecole')).toEqual(
        table,
      );
    },
  );

  it('explain their columns on a second sheet, both read from right to left in Arabic', async () => {
    const texts = importTexts('ar');
    const columns = namedColumns(subjects, texts);

    const sheets = await sheetsOf(await buildXlsxTemplate('المواد', columns, texts));

    expect(sheets.map(({ name }) => name)).toEqual(['المواد', 'مساعدة']);
    expect(sheets.map(({ views }) => views[0]?.rightToLeft)).toEqual([true, true]);
    expect(sheets[1]?.getRow(2).values).toEqual([undefined, 'الاسم', 'نعم', '']);
  });
});
