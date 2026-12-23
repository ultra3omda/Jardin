import { PassThrough } from 'node:stream';
import { buffer } from 'node:stream/consumers';

import archiver from 'archiver';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { MAX_IMPORT_ROWS, parseImportFile } from './file-parse.util';
import { readImportFile } from './read-import-file';

const LAST_ROW_OF_EXCEL = 1_048_576;
const WHOLE_SHEET = `A1:XFD${LAST_ROW_OF_EXCEL}`;
const MEGABYTE = 1024 * 1024;
const OPEN_XML = 'http://schemas.openxmlformats.org';
const OFFICE_RELATIONS = `${OPEN_XML}/officeDocument/2006/relationships`;
const LONG_TEXT = 'Klasso '.repeat(2000);

const text = (ref: string, value: string): string =>
  `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
const HEADER_AND_ONE_ROW = `<row r="1">${text('A1', 'Nom')}</row><row r="2">${text('A2', 'Amira')}</row>`;

/** A cell that shows the text written once for the whole workbook. */
const shared = (ref: string): string => `<c r="${ref}" t="s"><v>0</v></c>`;
const everyLine = (cell: (ref: string) => string): string =>
  Array.from({ length: MAX_IMPORT_ROWS }, (_, index) => index + 2)
    .map((line) => `<row r="${line}">${cell(`A${line}`)}</row>`)
    .join('');

interface Forgery {
  rows?: string;
  sharedText?: string;
  aroundRows?: string;
  names?: string;
  picture?: Buffer;
}

/** A workbook written by hand, to put in it what no spreadsheet would. */
async function forge(forgery: Forgery = {}): Promise<Buffer> {
  const { rows = HEADER_AND_ONE_ROW, aroundRows = '', names = '', sharedText, picture } = forgery;
  const relations = (parts: Array<[type: string, target: string]>): string => {
    const links = parts.map(
      ([type, target], index) =>
        `<Relationship Id="rId${index + 1}" Type="${OFFICE_RELATIONS}/${type}" Target="${target}"/>`,
    );
    return `<Relationships xmlns="${OPEN_XML}/package/2006/relationships">${links.join('')}</Relationships>`;
  };
  const main = `xmlns="${OPEN_XML}/spreadsheetml/2006/main"`;

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.append(relations([['officeDocument', 'xl/workbook.xml']]), { name: '_rels/.rels' });
  archive.append(
    relations([
      ['worksheet', 'worksheets/sheet1.xml'],
      ['sharedStrings', 'sharedStrings.xml'],
    ]),
    { name: 'xl/_rels/workbook.xml.rels' },
  );
  archive.append(`<sst ${main}><si><t>${sharedText ?? ''}</t></si></sst>`, {
    name: 'xl/sharedStrings.xml',
  });
  archive.append(
    `<workbook ${main} xmlns:r="${OFFICE_RELATIONS}"><sheets><sheet name="Feuille" sheetId="1" r:id="rId1"/></sheets>${names}</workbook>`,
    { name: 'xl/workbook.xml' },
  );
  archive.append(`<worksheet ${main}><sheetData>${rows}</sheetData>${aroundRows}</worksheet>`, {
    name: 'xl/worksheets/sheet1.xml',
  });
  if (picture) archive.append(picture, { name: 'xl/media/image1.png' });

  const file = buffer(archive.pipe(new PassThrough()));
  await archive.finalize();
  return file;
}

async function workbookOf(rows: ExcelJS.CellValue[][]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet('Élèves').addRows(rows);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const SCHOOL = 'ecole';
const read = (buffer: Buffer, originalname: string) =>
  readImportFile({ buffer, originalname }, SCHOOL);
/** The names in the first column of a workbook. */
const namesIn = async (file: Buffer) =>
  (await read(file, 'a.xlsx')).lines.map(({ cells }) => cells[0]);

/** Each workbook starts a process, which takes seconds on a busy computer. */
const WITH_PROCESSES = { timeout: 60_000 };

describe('readImportFile', WITH_PROCESSES, () => {
  describe('with a workbook', () => {
    it('reads the lines under the header, whatever the kind of their cells', async () => {
      const file = await workbookOf([
        [' Nom ', 'Naissance', 'Note', 'E-mail', 'Total'],
        [
          { richText: [{ text: 'Ben ' }, { text: 'Salah' }] },
          new Date('2018-03-09T00:00:00.000Z'),
          14.5,
          { text: 'amira@example.test', hyperlink: 'mailto:amira@example.test' },
          { formula: 'C2*2', result: 29 },
        ],
        [],
        ['Trabelsi', null, 0, '', ''],
      ]);

      expect(await read(file, 'eleves.XLSX')).toEqual({
        headers: ['Nom', 'Naissance', 'Note', 'E-mail', 'Total'],
        lines: [
          { line: 2, cells: ['Ben Salah', '2018-03-09', '14.5', 'amira@example.test', '29'] },
          { line: 4, cells: ['Trabelsi', '', '0', '', ''] },
        ],
      });
      expect(await parseImportFile(file, 'eleves.xlsx', SCHOOL)).toMatchObject([
        { Nom: 'Ben Salah', Total: '29' },
        { Nom: 'Trabelsi', Naissance: '' },
      ]);
    });

    it('says which cells are in error, the first ones by their name', async () => {
      const broken: ExcelJS.CellValue[][] = Array.from({ length: 7 }, () => [{ error: '#N/A' }]);

      await expect(read(await workbookOf([['Nom'], ...broken]), 'a.xlsx')).rejects.toMatchObject({
        response: {
          code: 'IMPORT_CELLS_IN_ERROR',
          message: expect.stringContaining('A2, A3, A4, A5, A6 et 2 de plus'),
        },
      });
    });

    it('reads a value forgotten at the very end of the sheet as one more line', async () => {
      const far = `<row r="${LAST_ROW_OF_EXCEL}">${text(`A${LAST_ROW_OF_EXCEL}`, 'x')}</row>`;

      const file = await forge({ rows: HEADER_AND_ONE_ROW + far });

      expect((await read(file, 'a.xlsx')).lines).toEqual([
        { line: 2, cells: ['Amira'] },
        { line: LAST_ROW_OF_EXCEL, cells: ['x'] },
      ]);
    });

    it('does not mind a choice offered in every cell of a column', async () => {
      const file = await forge({
        aroundRows: `<dataValidations count="1"><dataValidation type="list" sqref="${WHOLE_SHEET}"><formula1>"M,F"</formula1></dataValidation></dataValidations>`,
      });

      expect(await namesIn(file)).toEqual(['Amira']);
    });

    it.each<[string, Forgery]>([
      [
        'merges every cell of the sheet',
        { aroundRows: `<mergeCells count="1"><mergeCell ref="${WHOLE_SHEET}"/></mergeCells>` },
      ],
      [
        'gives a name to every cell of the sheet',
        {
          names: `<definedNames><definedName name="tout">Feuille!$A$1:$XFD$${LAST_ROW_OF_EXCEL}</definedName></definedNames>`,
        },
      ],
      ['swells when it is opened', { picture: Buffer.alloc(200 * MEGABYTE) }],
      [
        'shows one long text on every line',
        {
          sharedText: LONG_TEXT,
          rows: `<row r="1">${text('A1', 'Nom')}</row>${everyLine(shared)}`,
        },
      ],
      [
        'has a title as long as a book',
        {
          sharedText: LONG_TEXT,
          rows: `<row r="1">${shared('A1')}</row>${everyLine((ref) => text(ref, 'x'))}`,
        },
      ],
    ])('refuses a workbook that %s, and goes on', async (_what, forgery) => {
      const file = await forge(forgery);
      expect(file.byteLength).toBeLessThan(MEGABYTE);

      await expect(read(file, 'a.xlsx')).rejects.toMatchObject({
        response: { code: 'IMPORT_FILE_TOO_HEAVY' },
      });
      expect(await namesIn(await forge())).toEqual(['Amira']);
    });

    it('says so when the file is no workbook', async () => {
      await expect(read(Buffer.from('Nom\nAmira\n'), 'a.xlsx')).rejects.toMatchObject({
        response: { code: 'XLSX_PARSE_ERROR', message: expect.not.stringContaining('zip') },
      });
    });
  });

  it('refuses more lines than it can check, of either kind', async () => {
    const lines = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => [`Élève ${index}`]);
    const tooMany = { response: { code: 'TOO_MANY_ROWS' } };
    const workbook = await workbookOf([['Nom'], ...lines]);
    const csv = Buffer.from(['Nom', ...lines].join('\n'));

    await expect(read(workbook, 'a.xlsx')).rejects.toMatchObject(tooMany);
    await expect(read(csv, 'a.csv')).rejects.toMatchObject(tooMany);
  });

  it('refuses a workbook of too many cells, even empty ones', async () => {
    const titles = Array.from({ length: 2000 }, (_, index) => `t${index}`);
    const lines = Array.from({ length: 101 }, () => ['x']);

    await expect(read(await workbookOf([titles, ...lines]), 'a.xlsx')).rejects.toMatchObject({
      response: { code: 'IMPORT_FILE_TOO_HEAVY' },
    });
  });

  it.each([
    ['many thousands of columns', `${'a,'.repeat(4000)}\n`.repeat(100)],
    ['one endless line', ','.repeat(400_000)],
  ])('refuses a CSV with %s', async (_what, content) => {
    await expect(read(Buffer.from(content), 'a.csv')).rejects.toMatchObject({
      response: { code: 'IMPORT_FILE_TOO_HEAVY' },
    });
  });

  it.each([
    ['of a French Excel', Buffer.from('Matière;Code\r\nFrançais;FR', 'latin1')],
    ['saved as UTF-8', Buffer.from('\uFEFFMatière;Code\r\nFrançais;FR')],
    ['separated by tabs', Buffer.from('Matière\tCode\nFrançais\tFR')],
    ['of an English spreadsheet', Buffer.from('Matière,Code\nFrançais,FR')],
  ])('reads the CSV %s', async (_which, file) => {
    expect(await read(file, 'matieres.csv')).toEqual({
      headers: ['Matière', 'Code'],
      lines: [{ line: 2, cells: ['Français', 'FR'] }],
    });
  });

  it('refuses a file without a line', async () => {
    const empty = { response: { code: 'EMPTY_FILE' } };

    await expect(read(await workbookOf([['Nom']]), 'a.xlsx')).rejects.toMatchObject(empty);
    await expect(read(Buffer.from('Nom\n'), 'a.csv')).rejects.toMatchObject(empty);
  });
});
