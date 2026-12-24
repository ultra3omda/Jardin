interface SerializedRequest {
  url?: string;
  query?: unknown;
}

/**
 * How a request is written in the logs. What people type in a search box ends
 * up in the address (a pupil's name, a parent's e-mail): only the path and the
 * names of the filters are kept.
 */
export function requestLog<T extends SerializedRequest>(
  request: T,
): Omit<T, 'query'> & { query: string[] } {
  return {
    ...request,
    url: request.url?.split('?')[0],
    query: Object.keys(request.query ?? {}),
  };
}

interface SerializedResponse {
  statusCode?: number | null;
  headers?: Record<string, unknown>;
}

/**
 * How an answer is written: how it ended and its size. Its other headers are left out, as the
 * name of a file to save can be the name of a pupil.
 */
export function responseLog({ statusCode, headers }: SerializedResponse): SerializedResponse {
  return { statusCode, headers: { 'content-length': headers?.['content-length'] } };
}
