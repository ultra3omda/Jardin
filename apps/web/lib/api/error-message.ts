import { DEFAULT_LOCALE, namedRefusal, refusalSentence, type Locale } from '@ecole-saas/shared';
import refusals from '@ecole-saas/shared/refusals/fr.json';

import errors from '@/messages/fr/errors.json';

import { ApiError, NO_ANSWER_STATUS } from './api-error';

const FRENCH = { ...errors, codes: refusals };

/** The `errors` namespace of the translations, in any language. */
export type ErrorTexts = typeof FRENCH;

type Failure = Pick<ApiError, 'status' | 'code' | 'body'>;

const SERVER_ERROR = 500;

/**
 * Says in one sentence what went wrong and what to do: from the code of the
 * error, else from its status. French unless given another language and its
 * texts; in a component, `useErrorMessage()` takes those of the interface.
 */
export function errorMessage(
  error: unknown,
  texts: ErrorTexts = FRENCH,
  language: Locale = DEFAULT_LOCALE,
): string {
  return error instanceof ApiError ? failureMessage(error, texts, language) : texts.generic;
}

/** The error of a failed call. Its `message` can be shown as it is, in French. */
export function apiFailure(status: number, code?: string, body?: unknown): ApiError {
  const message = failureMessage({ status, code, body }, FRENCH, DEFAULT_LOCALE);
  return new ApiError(status, message, code, body);
}

function failureMessage(failure: Failure, texts: ErrorTexts, language: Locale): string {
  const { status, code = '', body } = failure;
  return (
    namedRefusal(language, code, body) ??
    refusalSentence(texts.codes, code) ??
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
  if (!code || status >= SERVER_ERROR) return undefined;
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
