import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

import { assertFewCells } from './csv-cells';
import type { Line } from './workbook/first-sheet';
import { readWorkbook } from './workbook/read-workbook';

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

/**
 * Parse an uploaded CSV or XLSX buffer into an array of string-keyed records,
 * keyed by the header row. Header cells are trimmed. Empty trailing rows are
 * dropped. Throws BadRequestException on malformed input or row-count overflow.
 *
 * `school` is who the file is read for: see `DemoSchoolsService.countedAs`.
 */
export async function parseImportFile(
  buffer: Buffer,
  filename: string,
  school: string,
): Promise<Line[]> {
  if (buffer.byteLength > MAX_IMPORT_BYTES) {
    throw new BadRequestException({
      code: 'FILE_TOO_LARGE',
      message: `Fichier trop volumineux (max ${MAX_IMPORT_BYTES / (1024 * 1024)} Mo).`,
    });
  }
  const isXlsx = /\.xlsx$/i.test(filename);
  const rows = isXlsx ? await readWorkbook(buffer, MAX_IMPORT_ROWS, school) : parseCsv(buffer);

  if (rows.length === 0) {
    throw new BadRequestException({ code: 'EMPTY_FILE', message: 'Le fichier ne contient aucune ligne.' });
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new BadRequestException({
      code: 'TOO_MANY_ROWS',
      message: `Trop de lignes (max ${MAX_IMPORT_ROWS}).`,
    });
  }
  return rows;
}

function parseCsv(buffer: Buffer): Line[] {
  assertFewCells(buffer);
  let records: Line[];
  try {
    records = parse(buffer, {
      columns: (header: string[]) => header.map((h) => h.trim()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      // One more than allowed is enough to know that there are too many.
      to: MAX_IMPORT_ROWS + 1,
    }) as Line[];
  } catch (e) {
    throw new BadRequestException({
      code: 'CSV_PARSE_ERROR',
      message: `CSV illisible : ${e instanceof Error ? e.message : String(e)}`,
    });
  }
  return records;
}
