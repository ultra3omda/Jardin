/**
 * What a refused request says to the person, in one sentence. The API answers with a code; the
 * sentences are in `refusals/<language>.json`, which the site and the phone both read. A new code
 * needs its sentence there: a test of the API looks for it.
 */
type Sentences = Readonly<Record<string, string>>;

/** Codes that mean, for a reader, the same thing as a code that has a sentence. */
const SAME_AS: Sentences = {
  EMAIL_TAKEN: 'EMAIL_ALREADY_USED',
  NOT_CLASS_TEACHER: 'NOT_ASSIGNED_TO_CLASS',
  NO_TENANT_CONTEXT: 'TENANT_REQUIRED',
  SECURITY_INCIDENT_NOT_FOUND: 'INCIDENT_NOT_FOUND',
  SLUG_TAKEN: 'TENANT_SLUG_TAKEN',
  TENANT_CONTEXT_REQUIRED: 'TENANT_REQUIRED',
  USER_NOT_FOUND: 'ACCOUNT_NOT_FOUND',
};

/** Refusals that the API still sends as an English text, without any code. */
const CODE_OF_TEXT: Sentences = {
  'A cash session is already open': 'CASH_SESSION_ALREADY_OPEN',
  'Already invoiced': 'ALREADY_INVOICED',
  'Invalid credentials': 'INVALID_CREDENTIALS',
};

const CODE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/;

/** The code of an answer, also when the API put it in `message`. */
export function refusalCode(body: unknown): string | undefined {
  const { code, message } = (body ?? {}) as { code?: unknown; message?: unknown };
  if (typeof code === 'string') return code;
  if (typeof message !== 'string') return undefined;
  return CODE.test(message) ? message : CODE_OF_TEXT[message];
}

/** The sentence of a code, among those of a language; none for a code that has not been given one. */
export function refusalSentence(sentences: Sentences, code: string): string | undefined {
  return CODE.test(code) ? sentences[SAME_AS[code] ?? code] : undefined;
}
