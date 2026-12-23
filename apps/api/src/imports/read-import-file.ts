import { readTable } from '../students/import/import-table';
import { MAX_IMPORT_ROWS, readSheet, refuseSize, refuseWeight } from './file-parse.util';
import type { Sheet } from './workbook/first-sheet';

/** What comes with a request. */
export type SentFile = Pick<Express.Multer.File, 'buffer' | 'originalname'>;

/** The table in a workbook or a CSV, however the spreadsheet chose to write it. */
export async function readImportFile(
  { buffer, originalname }: SentFile,
  school: string,
): Promise<Sheet> {
  if (/\.xlsx$/i.test(originalname)) return readSheet(buffer, school);

  refuseWeight(buffer);
  const table = await readTable(buffer, originalname, { maxLines: MAX_IMPORT_ROWS, school });
  refuseSize(table);
  return table;
}
