import { MAX_IMPORT_CELLS } from './import-limits';
import { refusal } from './refusal';

const SEPARATORS = new Set([',', ';', '\t'].map((separator) => separator.charCodeAt(0)));

/**
 * Refuses a CSV of too many cells before anything reads it: a few megabytes of
 * separators become hundreds of megabytes of empty cells.
 */
export function assertFewCells(file: Buffer): void {
  let cells = 0;
  for (const byte of file) {
    if (SEPARATORS.has(byte)) cells += 1;
  }
  if (cells > MAX_IMPORT_CELLS) throw refusal('IMPORT_FILE_TOO_HEAVY');
}
