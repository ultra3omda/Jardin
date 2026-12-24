import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

import { assertFewCells } from '../../imports/csv-cells';
import { parseImportFile } from '../../imports/file-parse.util';

export interface TableLine {
  /** As numbered by a spreadsheet: the header is line 1. */
  line: number;
  cells: string[];
}

export interface ImportTable {
  headers: string[];
  lines: TableLine[];
}

export interface ReadLimits {
  /** Reading stops one line further: enough to know that there are too many. */
  maxLines: number;
  /** Who the file is read for: see `DemoSchoolsService.countedAs`. */
  school: string;
}

interface CsvRecord {
  record: string[];
  info: { lines: number };
}

const SEPARATORS = [';', ',', '\t'];
const HEADER_LINES = 1;
const FIRST_LINE_AFTER_HEADER = HEADER_LINES + 1;

/** What Windows-1252 puts from 0x80 to 0x9F, where Latin-1 only has control characters. */
const WINDOWS_1252_HIGH = '€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ';

/** Reads an Excel workbook or a CSV, however the spreadsheet chose to write it. */
export async function readTable(
  buffer: Buffer,
  filename: string,
  { maxLines, school }: ReadLimits,
): Promise<ImportTable> {
  return /\.xlsx$/i.test(filename)
    ? readWorkbook(buffer, filename, school)
    : readCsv(buffer, maxLines);
}

/**
 * `CSV` in a French Excel is Windows-1252, `CSV UTF-8` starts with a byte order
 * mark. Accents written in the first are not valid UTF-8, which tells them apart.
 * The Windows table is spelled out: some Node releases read it as Latin-1.
 */
export function decodeText(buffer: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return buffer
      .toString('latin1')
      .replace(/[\x80-\x9f]/g, (char) => WINDOWS_1252_HIGH[char.charCodeAt(0) - 0x80] ?? char);
  }
}

/** Told by the header line alone: further down, an address may hold any of them. */
export function detectSeparator(text: string): string {
  const header = text.trimStart().split(/\r?\n/, 1)[0] ?? '';
  const bare = header.replace(/"[^"]*"/g, '');
  const uses = SEPARATORS.map((separator) => bare.split(separator).length);
  return SEPARATORS[uses.indexOf(Math.max(...uses))] ?? ',';
}

function readCsv(buffer: Buffer, maxLines: number): ImportTable {
  assertFewCells(buffer);
  const text = decodeText(buffer);
  const [header, ...lines] = parseCsv(text, maxLines).map(({ record, info }) => ({
    line: info.lines,
    cells: record,
  }));
  return { headers: header?.cells ?? [], lines };
}

function parseCsv(text: string, maxLines: number): CsvRecord[] {
  try {
    return parse(text, {
      delimiter: detectSeparator(text),
      info: true,
      relax_column_count: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
      to: HEADER_LINES + maxLines + 1,
      trim: true,
    }) as unknown as CsvRecord[];
  } catch (error) {
    throw new BadRequestException({
      code: 'IMPORT_FILE_UNREADABLE',
      message: `Ce fichier CSV est illisible (${error instanceof Error ? error.message : 'erreur inconnue'}).`,
    });
  }
}

async function readWorkbook(
  buffer: Buffer,
  filename: string,
  school: string,
): Promise<ImportTable> {
  const records = await parseImportFile(buffer, filename, school);
  const headers = Object.keys(records[0] ?? {});
  return {
    headers,
    lines: records.map((record, index) => ({
      line: index + FIRST_LINE_AFTER_HEADER,
      cells: headers.map((header) => record[header] ?? ''),
    })),
  };
}
