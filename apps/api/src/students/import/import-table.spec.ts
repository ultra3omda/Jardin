import { describe, expect, it } from 'vitest';

import { decodeText, detectSeparator, readTable } from './import-table';

const BYTE_ORDER_MARK = '\uFEFF';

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

    const table = await readTable(Buffer.from(text), 'f.csv');

    expect(table).toEqual({
      headers: ['a', 'b'],
      lines: [
        { line: 2, cells: ['1', '2'] },
        { line: 6, cells: ['on two\nlines', '4'] },
        { line: 7, cells: ['5', '6'] },
      ],
    });
  });

  it('keeps the lines that are too short or too long', async () => {
    const { lines } = await readTable(Buffer.from('a,b\n1\n1,2,3'), 'f.csv');

    expect(lines.map(({ cells }) => cells)).toEqual([['1'], ['1', '2', '3']]);
  });

  it('explains that a file is broken', async () => {
    await expect(readTable(Buffer.from('a;b\n"never closed;2'), 'f.csv')).rejects.toMatchObject({
      response: { code: 'IMPORT_FILE_UNREADABLE', message: expect.stringContaining('illisible') },
    });
  });

  it('is empty for an empty file', async () => {
    expect(await readTable(Buffer.from(''), 'f.csv')).toEqual({ headers: [], lines: [] });
  });
});
