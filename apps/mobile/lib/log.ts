/**
 * Where unexpected errors go. The console for now: crash reporting would plug
 * in here. Pass a fixed context and the error, never personal data or a token.
 */
export function reportError(context: string, error: unknown): void {
  const cause = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error';
  console.error(`[klasso] ${context} (${cause})`);
}
