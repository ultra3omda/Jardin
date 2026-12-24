/**
 * Reads one workbook, in a process of its own started by `read-workbook.ts`.
 *
 * A file of a few kilobytes can ask for more memory than the server has, in
 * more ways than can be listed. Here only this process dies of it.
 */
import { existsSync, writeFileSync } from 'node:fs';

import { assertArchiveFits } from './archive-size';
import { readFirstSheet, type Sheet } from './first-sheet';
import { TooHeavyError } from './too-heavy.error';
import { UnreadableCellsError } from './unreadable-cells.error';

/** Many times what the longest list allowed takes, pictures and styles included. */
const MAX_OPENED_BYTES = 64 * 1024 * 1024;

/** On Linux: the first process to end when the machine has no memory left. */
const OUT_OF_MEMORY_RANK = '/proc/self/oom_score_adj';
const FIRST_TO_END = '1000';

export interface Question {
  file: Buffer;
  maxLines: number;
}

export type Answer =
  | { sheet: Sheet }
  | { refusal: 'too-heavy' | 'unreadable' }
  | { refusal: 'cells-in-error'; cells: string[] };

async function answerTo({ file, maxLines }: Question): Promise<Answer> {
  try {
    assertArchiveFits(file, MAX_OPENED_BYTES);
    return { sheet: await readFirstSheet(file, maxLines) };
  } catch (error) {
    if (error instanceof UnreadableCellsError) {
      return { refusal: 'cells-in-error', cells: error.cells };
    }
    return { refusal: error instanceof TooHeavyError ? 'too-heavy' : 'unreadable' };
  }
}

if (existsSync(OUT_OF_MEMORY_RANK)) writeFileSync(OUT_OF_MEMORY_RANK, FIRST_TO_END);

process.once('message', (question: Question) => {
  void answerTo(question).then((answer) => {
    process.send?.(answer, undefined, undefined, () => process.exit());
  });
});
