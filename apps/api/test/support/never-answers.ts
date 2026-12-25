/** A service outside that never answers: only the time limit ends the wait. */
export function neverAnswers(
  _url: unknown,
  { signal }: { signal?: AbortSignal | null } = {},
): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason as Error));
  });
}
