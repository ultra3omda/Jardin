import { errorKind } from '../../src/common/logger/error-kind';

/**
 * What stopped a script, for a log that anybody can read. Our own messages are said as
 * they are; that of a database error may quote a row, or the address of the server.
 */
export function failureOf(error: unknown): string {
  const isOurs = error instanceof Error && error.name === 'Error' && !('code' in error);
  return isOurs ? error.message : errorKind(error);
}
