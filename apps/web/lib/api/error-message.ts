import fr from '@/messages/fr.json';

import { ApiError, NO_ANSWER_STATUS } from './api-error';

/** The `errors` namespace of the translations, in any language. */
export type ErrorTexts = typeof fr.errors;

type Failure = Pick<ApiError, 'status' | 'code' | 'body'>;

const SERVER_ERROR = 500;

/** Codes that mean, for a user, the same thing as a code that has a sentence. */
const SAME_AS: Record<string, keyof ErrorTexts['codes']> = {
  ATTACHMENT_CONTENT_TYPE_FORBIDDEN: 'FILE_TYPE_FORBIDDEN',
  BRAND_CONTENT_TYPE_FORBIDDEN: 'FILE_TYPE_FORBIDDEN',
  MEDIA_CONTENT_TYPE_FORBIDDEN: 'FILE_TYPE_FORBIDDEN',
  PHOTO_CONTENT_TYPE_FORBIDDEN: 'FILE_TYPE_FORBIDDEN',
  EMAIL_TAKEN: 'EMAIL_ALREADY_USED',
  NOT_CLASS_TEACHER: 'NOT_ASSIGNED_TO_CLASS',
  NO_TENANT_CONTEXT: 'TENANT_REQUIRED',
  TENANT_CONTEXT_REQUIRED: 'TENANT_REQUIRED',
  SLUG_TAKEN: 'TENANT_SLUG_TAKEN',
};

/** Refusals the API still sends as an English text, without any code. */
const CODE_OF_TEXT: Record<string, keyof ErrorTexts['codes']> = {
  'A cash session is already open': 'CASH_SESSION_ALREADY_OPEN',
  'Already invoiced': 'ALREADY_INVOICED',
  'Invalid credentials': 'INVALID_CREDENTIALS',
};

/** Coded refusals whose text is a note to developers, in English. */
const TEXT_FOR_DEVELOPERS = new Set(['BRAND_URL_NOT_IN_R2', 'TARGET_CLASS_NOT_FOUND']);

/** The code of an answer, also when the API put it in `message`. */
export function errorCode(body: unknown): string | undefined {
  const { code, message } = (body ?? {}) as { code?: unknown; message?: unknown };
  if (typeof code === 'string') return code;
  if (typeof message !== 'string') return undefined;
  return /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(message) ? message : CODE_OF_TEXT[message];
}

/**
 * Says in one sentence what went wrong and what to do: from the code of the
 * error, else from its status. French unless given the texts of another
 * language; in a component, `useErrorMessage()` takes those of the interface.
 */
export function errorMessage(error: unknown, texts: ErrorTexts = fr.errors): string {
  return error instanceof ApiError ? failureMessage(error, texts) : texts.generic;
}

/** The error of a failed call. Its `message` can be shown as it is, in French. */
export function apiFailure(status: number, code?: string, body?: unknown): ApiError {
  return new ApiError(status, failureMessage({ status, code, body }, fr.errors), code, body);
}

function failureMessage(failure: Failure, texts: ErrorTexts): string {
  const { status, code = '' } = failure;
  const codes: Record<string, string> = texts.codes;
  return (
    codes[SAME_AS[code] ?? code] ??
    writtenForUsers(failure) ??
    familyMessage(code, texts) ??
    statusMessage(status, texts)
  );
}

/**
 * The server's own text, which can name a limit or a line of a file. Only a
 * refusal with a code has one written for users: without a code it is a text
 * of the framework or of a developer, in English.
 */
function writtenForUsers({ status, code, body }: Failure): string | undefined {
  if (!code || TEXT_FOR_DEVELOPERS.has(code) || status >= SERVER_ERROR) return undefined;
  const { message } = (body ?? {}) as { message?: unknown };
  return typeof message === 'string' && message !== code ? message : undefined;
}

function familyMessage(code: string, texts: ErrorTexts): string | undefined {
  if (code.endsWith('_ALREADY_EXISTS')) return texts.codes.ALREADY_EXISTS;
  if (code.endsWith('_NOT_FOUND')) return texts.status['404'];
  return undefined;
}

function statusMessage(status: number, texts: ErrorTexts): string {
  if (status === NO_ANSWER_STATUS) return texts.network;
  if (status >= SERVER_ERROR) return texts.status.unavailable;
  return (texts.status as Record<string, string>)[status] ?? texts.generic;
}
