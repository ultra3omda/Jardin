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
