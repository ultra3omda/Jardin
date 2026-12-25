/**
 * Where unexpected errors go: the console. A page that breaks is also told to
 * whoever maintains Klasso, see `crash-report.ts`. Pass a fixed context and the
 * error, never personal data or a token.
 */
export function reportError(context: string, error: unknown): void {
  const cause = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error';
  console.error(`[klasso] ${context} (${cause})`);
}
