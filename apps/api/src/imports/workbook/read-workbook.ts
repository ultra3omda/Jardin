import { fork } from 'node:child_process';
import { extname, join } from 'node:path';

import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';

import { WorkQueue } from '../../common/async/work-queue';
import { fileTooHeavy } from '../file-too-heavy';
import type { Line } from './first-sheet';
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

const readers = new WorkQueue(1);
/** The schools with a file being read, or waiting its turn. */
const served = new Set<string>();

/**
 * The lines of the first sheet of a workbook that comes from anybody. A `school`
 * has one file read at a time, so that none takes all the places.
 */
export async function readWorkbook(
  file: Buffer,
  maxLines: number,
  school: string,
): Promise<Line[]> {
  if (served.has(school) || readers.waiting >= MAX_WAITING) {
    throw new ServiceUnavailableException({
      code: 'IMPORT_BUSY',
      message: 'Un autre fichier est en cours de lecture. Réessayez dans une minute.',
    });
  }
  served.add(school);
  try {
    return linesOf(await readers.run(() => ask({ file, maxLines })));
  } finally {
    served.delete(school);
  }
}

function linesOf(answer: Answer): Line[] {
  if ('lines' in answer) return answer.lines;
  if (answer.refusal === 'too-heavy') throw fileTooHeavy();
  throw new BadRequestException({
    code: 'XLSX_PARSE_ERROR',
    message:
      'Ce fichier Excel est illisible. Enregistrez-le de nouveau au format .xlsx ou en CSV, puis réessayez.',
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
