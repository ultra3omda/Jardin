import { HttpException, HttpStatus } from '@nestjs/common';

import { importTexts, type ImportTexts, type RefusalTexts } from './texts';

type Code = keyof RefusalTexts;
type Values<C extends Code> = Parameters<RefusalTexts[C]>;

/** For the refusals that do not say that something is wrong with the file. */
const STATUS: Partial<Record<Code, HttpStatus>> = {
  CSV_TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE,
  FILE_TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE,
  DEMO_SCHOOL_LIMIT: HttpStatus.FORBIDDEN,
  IMPORT_BUSY: HttpStatus.SERVICE_UNAVAILABLE,
};

/**
 * Why nothing is read of a whole file. It is said in French until `inWordsOf` gives it to its
 * reader: what reads a file does not know for whom.
 */
export function refusal<C extends Code>(code: C, ...[values]: Values<C>): HttpException {
  const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
  return new HttpException(bodyOf(importTexts(), code, values), status);
}

/** An error as whoever sent the file will read it. Those that are not about a file stay as they are. */
export function inWordsOf(texts: ImportTexts, error: unknown): unknown {
  if (!(error instanceof HttpException)) return error;
  const { code, ...values } = error.getResponse() as { code?: string };
  if (!code || !(code in texts.refusal)) return error;
  return new HttpException(bodyOf(texts, code as Code, values), error.getStatus());
}

function bodyOf(texts: ImportTexts, code: Code, values: object | undefined) {
  const say = texts.refusal[code] as (values: object | undefined) => string;
  return { ...values, code, message: say(values) };
}
