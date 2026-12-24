import { describe, expect, it } from 'vitest';

import { ApiError, INVALID_ANSWER, NETWORK_ERROR } from '../api-error';
import { apiOk } from '../http';
import { mayBeRecorded, UnknownOutcome } from '../money-write';

describe('money that may be recorded although the page was not told', () => {
  it.each([
    ['no answer came', new ApiError(0, '', NETWORK_ERROR)],
    ['a server in between answered for the API', new ApiError(502, '')],
    ['what came is not an answer of the API', new ApiError(200, '', INVALID_ANSWER)],
    ['it could not be looked for', new UnknownOutcome()],
  ])('is so when %s', (_, error) => {
    expect(mayBeRecorded(error)).toBe(true);
  });

  it('is so when the connection was lost in the middle of the answer', async () => {
    const cut = new ReadableStream({ start: (body) => body.error(new TypeError('Lost')) });
    const error = await apiOk(new Response(cut, { status: 201 })).catch((e: unknown) => e);

    expect(error).toMatchObject({ name: 'ApiError', status: 0, code: NETWORK_ERROR });
    expect(mayBeRecorded(error)).toBe(true);
  });

  it.each([
    ['nothing went wrong', null],
    ['the API refused it', new ApiError(409, '', 'INVOICE_CANCELLED')],
    ['the API says that it could not do it', new ApiError(503, '', 'UNAVAILABLE')],
    ['it was not even sent', new Error('Session expirée.')],
  ])('is not when %s', (_, error) => {
    expect(mayBeRecorded(error)).toBe(false);
  });
});
