import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { decodeText, detectSeparator, readTable } from './import-table';

const BYTE_ORDER_MARK = '\uFEFF';
const LIMITS = { maxLines: 3, school: 'school' };

describe('decodeText', () => {
  it('reads UTF-8, with or without a byte order mark', () => {
    expect(decodeText(Buffer.from('Élyès;أمين'))).toBe('Élyès;أمين');
    expect(decodeText(Buffer.from(`${BYTE_ORDER_MARK}Prénom`))).toBe('Prénom');
  });

  it('reads the Windows encoding of a French Excel', () => {
    expect(decodeText(Buffer.from('Élyès, 12 €'.replace('€', '\x80'), 'latin1'))).toBe(
      'Élyès, 12 €',
    );
  });
});

describe('detectSeparator', () => {
  it.each([
    ['prenom;nom;adresse\nLina;Ben Ali;"3, rue, des, Lilas"', ';'],
    ['prenom,nom\nLina;Ben Ali;x;y,z', ','],
    ['prenom\tnom\nLina\tBen Ali', '\t'],
    ['"nom; prénom",classe,sexe', ','],
    ['\r\nprenom;nom', ';'],
    ['prenom', ';'],
  ])('is told by the header line of %j', (text, separator) => {
    expect(detectSeparator(text)).toBe(separator);
  });
});

describe('readTable', () => {
  it('numbers the lines as a spreadsheet does, blank ones included', async () => {
    const text = 'a;b\n1;2\n\n;\n"on two\nlines";4\n5;6';

    const table = await readTable(Buffer.from(text), 'f.csv', LIMITS);

    expect(table).toEqual({
      headers: ['a', 'b'],
      lines: [
        { line: 2, cells: ['1', '2'] },
        { line: 6, cells: ['on two\nlines', '4'] },
        { line: 7, cells: ['5', '6'] },
      ],
    });
  });

  it('numbers those of a workbook in the same way', { timeout: 60_000 }, async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Élèves').addRows([['a', 'b'], ['1', '2'], [], [], ['5', '6']]);

    const file = Buffer.from(await workbook.xlsx.writeBuffer());

    expect(await readTable(file, 'f.xlsx', LIMITS)).toEqual({
      headers: ['a', 'b'],
      lines: [
        { line: 2, cells: ['1', '2'] },
        { line: 5, cells: ['5', '6'] },
      ],
    });
  });

  it('keeps the lines that are too short or too long', async () => {
    const { lines } = await readTable(Buffer.from('a,b\n1\n1,2,3'), 'f.csv', LIMITS);

    expect(lines.map(({ cells }) => cells)).toEqual([['1'], ['1', '2', '3']]);
  });

  it('reads one line more than allowed, never the whole of a huge list', async () => {
    const { lines } = await readTable(Buffer.from('a;b\n' + '1;2\n'.repeat(50)), 'f.csv', LIMITS);

    expect(lines).toHaveLength(LIMITS.maxLines + 1);
  });

  it('refuses a file made of separators before reading it', async () => {
    const file = Buffer.from('a,b\n' + ','.repeat(300_000));

    await expect(readTable(file, 'f.csv', LIMITS)).rejects.toMatchObject({
      response: { code: 'IMPORT_FILE_TOO_HEAVY' },
    });
  });

  it('explains that a file is broken', async () => {
    await expect(
      readTable(Buffer.from('a;b\n"never closed;2'), 'f.csv', LIMITS),
    ).rejects.toMatchObject({
      response: { code: 'IMPORT_FILE_UNREADABLE', message: expect.stringContaining('illisible') },
    });
  });

  it('is empty for an empty file', async () => {
    expect(await readTable(Buffer.from(''), 'f.csv', LIMITS)).toEqual({ headers: [], lines: [] });
  });
});
