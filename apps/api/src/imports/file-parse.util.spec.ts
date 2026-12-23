import { PassThrough } from 'node:stream';
import { buffer } from 'node:stream/consumers';

import archiver from 'archiver';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { MAX_IMPORT_ROWS, parseImportFile } from './file-parse.util';

const LAST_ROW_OF_EXCEL = 1_048_576;
const WHOLE_SHEET = `A1:XFD${LAST_ROW_OF_EXCEL}`;
const MEGABYTE = 1024 * 1024;
const OPEN_XML = 'http://schemas.openxmlformats.org';
const OFFICE_RELATIONS = `${OPEN_XML}/officeDocument/2006/relationships`;

const text = (ref: string, value: string): string =>
  `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
const HEADER_AND_ONE_ROW = `<row r="1">${text('A1', 'Nom')}</row><row r="2">${text('A2', 'Amira')}</row>`;

interface Forgery {
  rows?: string;
  aroundRows?: string;
  names?: string;
  picture?: Buffer;
}

/** A workbook written by hand, to put in it what no spreadsheet would. */
async function forge(forgery: Forgery = {}): Promise<Buffer> {
  const { rows = HEADER_AND_ONE_ROW, aroundRows = '', names = '', picture } = forgery;
  const relation = (type: string, target: string): string =>
    `<Relationships xmlns="${OPEN_XML}/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE_RELATIONS}/${type}" Target="${target}"/></Relationships>`;
  const main = `xmlns="${OPEN_XML}/spreadsheetml/2006/main"`;

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.append(relation('officeDocument', 'xl/workbook.xml'), { name: '_rels/.rels' });
  archive.append(relation('worksheet', 'worksheets/sheet1.xml'), {
    name: 'xl/_rels/workbook.xml.rels',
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

describe('parseImportFile', () => {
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

      expect(await parseImportFile(file, 'eleves.xlsx')).toEqual([
        {
          Nom: 'Ben Salah',
          Naissance: '2018-03-09',
          Note: '14.5',
          'E-mail': 'amira@example.test',
          Total: '29',
        },
        { Nom: 'Trabelsi', Naissance: '', Note: '0', 'E-mail': '', Total: '' },
      ]);
    });

    it('reads a value forgotten at the very end of the sheet as one more line', async () => {
      const far = `<row r="${LAST_ROW_OF_EXCEL}">${text(`A${LAST_ROW_OF_EXCEL}`, 'x')}</row>`;

      const file = await forge({ rows: HEADER_AND_ONE_ROW + far });

      expect(await parseImportFile(file, 'a.xlsx')).toEqual([{ Nom: 'Amira' }, { Nom: 'x' }]);
    });

    it('does not mind a choice offered in every cell of a column', async () => {
      const file = await forge({
        aroundRows: `<dataValidations count="1"><dataValidation type="list" sqref="${WHOLE_SHEET}"><formula1>"M,F"</formula1></dataValidation></dataValidations>`,
      });

      expect(await parseImportFile(file, 'a.xlsx')).toEqual([{ Nom: 'Amira' }]);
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
    ])('refuses a workbook that %s, and goes on', async (_what, forgery) => {
      const file = await forge(forgery);
      expect(file.byteLength).toBeLessThan(MEGABYTE);

      await expect(parseImportFile(file, 'a.xlsx')).rejects.toMatchObject({
        response: { code: 'WORKBOOK_TOO_HEAVY' },
      });
      expect(await parseImportFile(await forge(), 'a.xlsx')).toEqual([{ Nom: 'Amira' }]);
    });

    it('says so when the file is no workbook', async () => {
      await expect(parseImportFile(Buffer.from('Nom\nAmira\n'), 'a.xlsx')).rejects.toMatchObject({
        response: { code: 'XLSX_PARSE_ERROR', message: expect.not.stringContaining('zip') },
      });
    });
  });

  it('refuses more lines than it can check, of either kind', async () => {
    const lines = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => [`Élève ${index}`]);
    const tooMany = { response: { code: 'TOO_MANY_ROWS' } };
    const workbook = await workbookOf([['Nom'], ...lines]);
    const csv = Buffer.from(['Nom', ...lines].join('\n'));

    await expect(parseImportFile(workbook, 'a.xlsx')).rejects.toMatchObject(tooMany);
    await expect(parseImportFile(csv, 'a.csv')).rejects.toMatchObject(tooMany);
  });

  it('refuses a file without a line', async () => {
    const empty = { response: { code: 'EMPTY_FILE' } };

    await expect(parseImportFile(await workbookOf([['Nom']]), 'a.xlsx')).rejects.toMatchObject(
      empty,
    );
    await expect(parseImportFile(Buffer.from('Nom\n'), 'a.csv')).rejects.toMatchObject(empty);
  });
});
