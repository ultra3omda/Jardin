/**
 * What went wrong, without the details: an error message may quote the row, the
 * address or the text it is about, and none of that belongs in the logs.
 */
export function errorKind(err: unknown): string {
  if (!(err instanceof Error)) return typeof err;
  const { code } = err as Error & { code?: unknown };
  return typeof code === 'string' ? `${err.name} ${code}` : err.name;
}
