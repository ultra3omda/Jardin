interface SerializedRequest {
  id?: unknown;
  method?: string;
  url?: string;
  query?: unknown;
  headers?: Record<string, unknown>;
}

/**
 * How a request is written in the logs, which hold nothing about a person: the privacy page
 * says so. What people type in a search box ends up in the address (a pupil's name, a parent's
 * e-mail): only the path and the names of the filters are kept. Where the visitor connects from
 * is left out too; the audit log has it for what is done to an account.
 */
export function requestLog({ id, method, url, query, headers }: SerializedRequest) {
  return {
    id,
    method,
    url: url?.split('?')[0],
    query: Object.keys(query ?? {}),
    headers: { 'user-agent': headers?.['user-agent'] },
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
