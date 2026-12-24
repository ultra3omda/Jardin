import { fork } from 'node:child_process';
import { extname, join } from 'node:path';

import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';

import { WorkQueue } from '../../common/async/work-queue';
import { fileTooHeavy } from '../file-too-heavy';
import type { Sheet } from './first-sheet';
import type { Answer, Question } from './workbook-reader.process';

const MAX_MEMORY_MB = 256;
const MAX_DURATION_MS = 20_000;
/** Each one that waits keeps its file in the memory of the server. */
const MAX_WAITING = 5;

const LANGUAGE = extname(__filename);
const READER = join(__dirname, `workbook-reader.process${LANGUAGE}`);
/** The tests run the sources as they are; the server runs what they compile to. */
const LOADER = LANGUAGE === '.ts' ? ['--import', 'tsx'] : [];

/** What Node answers when the program itself fails: never the fault of the file. */
const BROKEN_READER = 1;

/** Enough to find the first ones: the others often come from the same formula. */
const MAX_CELLS_NAMED = 5;

const readers = new WorkQueue(1);
/** The schools with a file being read, or waiting its turn. */
const served = new Set<string>();

/**
 * The first sheet of a workbook that comes from anybody. A `school` has one file
 * read at a time, so that none takes all the places.
 */
export async function readWorkbook(file: Buffer, maxLines: number, school: string): Promise<Sheet> {
  if (served.has(school) || readers.waiting >= MAX_WAITING) {
    throw new ServiceUnavailableException({
      code: 'IMPORT_BUSY',
      message: 'Un autre fichier est en cours de lecture. Réessayez dans une minute.',
    });
  }
  served.add(school);
  try {
    return sheetOf(await readers.run(() => ask({ file, maxLines })));
  } finally {
    served.delete(school);
  }
}

function sheetOf(answer: Answer): Sheet {
  if ('sheet' in answer) return answer.sheet;
  if (answer.refusal === 'too-heavy') throw fileTooHeavy();
  if (answer.refusal === 'cells-in-error') throw cellsInError(answer.cells);
  throw new BadRequestException({
    code: 'XLSX_PARSE_ERROR',
    message:
      'Ce fichier Excel est illisible. Enregistrez-le de nouveau au format .xlsx ou en CSV, puis réessayez.',
  });
}

function cellsInError(cells: readonly string[]): BadRequestException {
  const named = cells.slice(0, MAX_CELLS_NAMED).join(', ');
  const others = cells.length - MAX_CELLS_NAMED;
  return new BadRequestException({
    code: 'IMPORT_CELLS_IN_ERROR',
    message:
      `Des cellules de ce fichier sont en erreur : ${named}` +
      `${others > 0 ? ` et ${others} de plus` : ''}. Corrigez-les ou videz-les, puis réessayez.`,
  });
}

function ask(question: Question): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const reader = fork(READER, {
      execArgv: [...LOADER, `--max-old-space-size=${MAX_MEMORY_MB}`],
      serialization: 'advanced',
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      timeout: MAX_DURATION_MS,
      killSignal: 'SIGKILL',
    });
    reader.once('message', (answer) => resolve(answer as Answer));
    // Not once: a process that does not start fails, and so does what is sent to it.
    reader.on('error', reject);
    reader.once('exit', (code) => {
      if (code === BROKEN_READER) reject(new Error('The workbook reader does not start'));
      // It ended without a word: it had no memory or no time left.
      else resolve({ refusal: 'too-heavy' });
    });
    reader.send(question);
  });
}
