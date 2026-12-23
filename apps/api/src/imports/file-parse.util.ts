import { BadRequestException } from '@nestjs/common';

import type { Sheet } from './workbook/first-sheet';
import { readWorkbook } from './workbook/read-workbook';

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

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

/** The same, each line by title: what the pupils' own import takes (`students/import`). */
export async function parseImportFile(
  buffer: Buffer,
  _filename: string,
  school: string,
): Promise<Record<string, string>[]> {
  const { headers, lines } = await readSheet(buffer, school);
  return lines.map(({ cells }) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])),
  );
}

export function refuseWeight(buffer: Buffer): void {
  if (buffer.byteLength <= MAX_IMPORT_BYTES) return;
  throw new BadRequestException({
    code: 'FILE_TOO_LARGE',
    message: `Fichier trop volumineux (max ${MAX_IMPORT_BYTES / (1024 * 1024)} Mo).`,
  });
}

export function refuseSize({ lines }: Pick<Sheet, 'lines'>): void {
  if (lines.length === 0) {
    throw new BadRequestException({
      code: 'EMPTY_FILE',
      message: 'Le fichier ne contient aucune ligne.',
    });
  }
  if (lines.length > MAX_IMPORT_ROWS) {
    throw new BadRequestException({
      code: 'TOO_MANY_ROWS',
      message: `Ce fichier a plus de ${MAX_IMPORT_ROWS} lignes : importez-en ${MAX_IMPORT_ROWS} au plus à la fois.`,
    });
  }
}
