import { refusal } from './refusal';
import type { Sheet } from './workbook/first-sheet';
import { readWorkbook } from './workbook/read-workbook';

export const MAX_IMPORT_ROWS = 2000;
const MEGABYTE = 1024 * 1024;
export const MAX_IMPORT_BYTES = 8 * MEGABYTE;

/**
 * Reads the first sheet of a workbook, or says why it cannot be imported.
 * `school` is who the file is read for: see `DemoSchoolsService.countedAs`.
 */
export async function readSheet(buffer: Buffer, school: string): Promise<Sheet> {
  refuseWeight(buffer);
  const sheet = await readWorkbook(buffer, MAX_IMPORT_ROWS, school);
  refuseSize(sheet);
  return sheet;
}

export function refuseWeight(buffer: Buffer): void {
  if (buffer.byteLength <= MAX_IMPORT_BYTES) return;
  throw refusal('FILE_TOO_LARGE', { megabytes: MAX_IMPORT_BYTES / MEGABYTE });
}

export function refuseSize({ lines }: Pick<Sheet, 'lines'>): void {
  if (lines.length === 0) throw refusal('EMPTY_FILE');
  if (lines.length > MAX_IMPORT_ROWS) throw refusal('TOO_MANY_ROWS', { max: MAX_IMPORT_ROWS });
}
