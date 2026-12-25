/** `status` of an error raised before any answer came back (offline, server unreachable). */
export const NO_ANSWER_STATUS = 0;

/** Codes given by the web app itself, next to the ones the API sends. */
export const NETWORK_ERROR = 'NETWORK_ERROR';
export const INVALID_ANSWER = 'INVALID_ANSWER';
export const UPLOAD_FAILED = 'UPLOAD_FAILED';
/** The chosen file could not be opened as an image: nothing was sent. */
export const PHOTO_UNREADABLE = 'PHOTO_UNREADABLE';
/** The session is over: refused by the API, closed, or replaced by another one. */
export const SESSION_EXPIRED = 'SESSION_EXPIRED';
/** This browser has no session at all. */
export const NO_SESSION = 'NO_SESSION';

/**
 * The one error a call to the API rejects with.
 *
 * Test `code` or `status` to react to it; `body` keeps the raw answer for the
 * few screens that need its details.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body?: unknown;

  constructor(status: number, message: string, code?: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}
