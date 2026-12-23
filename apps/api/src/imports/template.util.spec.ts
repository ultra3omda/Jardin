import { describe, expect, it } from 'vitest';

import { readImportFile } from './read-import-file';
import { IMPORT_ENTITIES } from './registry';
import { buildCsvTemplate, buildXlsxTemplate } from './template.util';

const BYTE_ORDER_MARK = '\uFEFF';
/** Reading a workbook starts a process, which takes seconds on a busy computer. */
const WITH_PROCESSES = { timeout: 60_000 };

describe('the templates to fill in', WITH_PROCESSES, () => {
  const subjects = IMPORT_ENTITIES.find(({ id }) => id === 'subjects')!;
  const table = {
    headers: subjects.columns.map(({ label }) => label),
    lines: [{ line: 2, cells: subjects.columns.map(({ example }) => example) }],
  };

  it('open in a French Excel with one column per title, and its accents', () => {
    const template = buildCsvTemplate(subjects.columns);

    expect(template.startsWith(`${BYTE_ORDER_MARK}Nom;Code;`)).toBe(true);
  });

  it('are read as they were written, a text with the separator in it included', async () => {
    const csv = Buffer.from(buildCsvTemplate(subjects.columns));
    const xlsx = await buildXlsxTemplate(subjects.label, subjects.columns);

    expect(await readImportFile({ buffer: csv, originalname: 'a.csv' }, 'ecole')).toEqual(table);
    expect(await readImportFile({ buffer: xlsx, originalname: 'a.xlsx' }, 'ecole')).toEqual(table);
  });
});
