import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { remindUnpaid } from './fees';
import {
  ANSWER_TIMEOUT_MS,
  ApiError,
  FILE_TIMEOUT_MS,
  apiBlob,
  apiDelete,
  apiFetch,
  apiGet,
  apiOk,
  apiPatch,
  apiPost,
  apiPostPublic,
  apiPut,
  apiUpload,
  authHeaders,
  uploadToStorage,
} from './http';

function makeResponse(status: number, body?: unknown): Response {
  if (body === undefined) return new Response(null, { status });
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => makeResponse(200, { ok: true }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function sentRequest(call = 0): { url: string; init: RequestInit; headers: Headers } {
  const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
  return { url, init, headers: new Headers(init.headers) };
}

describe('authHeaders', () => {
  it('includes bearer token and json content type', () => {
    expect(authHeaders('abc')).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer abc',
    });
  });
});

describe('apiOk', () => {
  it('parses JSON body on 200', async () => {
    expect(await apiOk<{ id: string }>(makeResponse(200, { id: 'x' }))).toEqual({ id: 'x' });
  });

  it('returns null on 204', async () => {
    expect(await apiOk(makeResponse(204))).toBeNull();
  });

  it('returns null when a 200 answer has no body, which is how the API says "nothing"', async () => {
    expect(await apiOk(new Response(null, { status: 200 }))).toBeNull();
    expect(await apiOk(new Response('', { status: 200 }))).toBeNull();
  });

  it('keeps falsy JSON values apart from an empty body', async () => {
    expect(await apiOk(makeResponse(200, 0))).toBe(0);
    expect(await apiOk(makeResponse(200, false))).toBe(false);
  });

  it('throws an ApiError that a screen can show, with the server text kept aside', async () => {
    const body = { message: ['title must be longer than or equal to 3 characters'] };

    await expect(apiOk(makeResponse(400, body))).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Certaines informations ne sont pas valides. Vérifiez votre saisie, puis réessayez.',
      body,
    });
  });

  it('keeps the code and the raw body, for screens that react to them', async () => {
    const body = { code: 'TENANT_SLUG_REQUIRED', availableTenantSlugs: ['a', 'b'] };

    const error = await apiOk(makeResponse(400, body)).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'TENANT_SLUG_REQUIRED', body });
  });

  it('throws ApiError, not a parser error, when the body of a failure is not JSON', async () => {
    const html = new Response('<html>Bad gateway</html>', { status: 502 });

    await expect(apiOk(html)).rejects.toMatchObject({ name: 'ApiError', status: 502 });
    await expect(apiOk(makeResponse(500))).rejects.toMatchObject({ name: 'ApiError', status: 500 });
  });

  it('throws ApiError when a success answer is not JSON, such as a captive portal page', async () => {
    const portal = new Response('<html>Wi-Fi login</html>', { status: 200 });

    await expect(apiOk(portal)).rejects.toBeInstanceOf(ApiError);
  });
});

describe('JSON requests', () => {
  it('apiGet calls fetch with auth headers and returns the parsed body', async () => {
    expect(await apiGet<{ ok: boolean }>('/api/x', 'tok')).toEqual({ ok: true });
    const { url, init } = sentRequest();
    expect(url).toBe('/api/x');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok',
    });
  });

  it.each([
    ['POST', apiPost],
    ['PATCH', apiPatch],
    ['PUT', apiPut],
  ] as const)('api%s sends its method and the body as JSON', async (method, send) => {
    await send('/api/x', 'tok', { name: 'CP-A' });

    const { init, headers } = sentRequest();
    expect(init.method).toBe(method);
    expect(init.body).toBe('{"name":"CP-A"}');
    expect(headers.get('content-type')).toBe('application/json');
    expect(headers.get('authorization')).toBe('Bearer tok');
  });

  it('apiDelete resolves when the API answers 200 with an empty body', async () => {
    fetchMock.mockResolvedValue(makeResponse(200));

    await expect(apiDelete('/api/x/1', 'tok')).resolves.toBeNull();
    expect(sentRequest().init.method).toBe('DELETE');
  });

  it('apiFetch takes a request init and adds the authentication to it', async () => {
    await apiFetch('/api/x', 'tok', { method: 'POST', body: '{"a":1}' });

    const { init, headers } = sentRequest();
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(headers.get('authorization')).toBe('Bearer tok');
  });

  it('apiPostPublic sends the body without any Authorization header', async () => {
    await apiPostPublic('/api/auth/login', { email: 'a@example.test' });

    const { init, headers } = sentRequest();
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"email":"a@example.test"}');
    expect(headers.has('authorization')).toBe(false);
    expect(headers.get('content-type')).toBe('application/json');
  });
});

describe('apiUpload', () => {
  it('leaves the content type to the browser, which knows the multipart boundary', async () => {
    const form = new FormData();
    form.append('file', new Blob(['a;b']), 'eleves.csv');

    await apiUpload('/api/imports/students?dryRun=true', 'tok', form);

    const { init, headers } = sentRequest();
    expect(init.method).toBe('POST');
    expect(init.body).toBe(form);
    expect(headers.has('content-type')).toBe(false);
    expect(headers.get('authorization')).toBe('Bearer tok');
  });
});

describe('apiBlob', () => {
  it('returns the file', async () => {
    fetchMock.mockResolvedValue(new Response('%PDF-1.7', { status: 200 }));

    const file = await apiBlob('/api/billing/invoices/1/pdf', 'tok');

    expect(await file.text()).toBe('%PDF-1.7');
    expect(sentRequest().headers.get('authorization')).toBe('Bearer tok');
  });

  it('rejects with the reason the API gave', async () => {
    fetchMock.mockResolvedValue(makeResponse(404, { code: 'INVOICE_NOT_FOUND' }));

    await expect(apiBlob('/api/billing/invoices/1/pdf', 'tok')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      code: 'INVOICE_NOT_FOUND',
    });
  });
});

describe('uploadToStorage', () => {
  const SIGNED_URL = 'https://bucket.example.test/photo.jpg?signature=abc';

  it('sends the raw file to the signed address, without our credentials', async () => {
    const file = new File(['jpeg'], 'photo.jpg', { type: 'image/jpeg' });

    await uploadToStorage(SIGNED_URL, file);

    const { url, init, headers } = sentRequest();
    expect(url).toBe(SIGNED_URL);
    expect(init.method).toBe('PUT');
    expect(init.body).toBe(file);
    expect(headers.get('content-type')).toBe('image/jpeg');
    expect(headers.has('authorization')).toBe(false);
  });

  it('rejects with ApiError when the storage refuses the file', async () => {
    fetchMock.mockResolvedValue(new Response('<Error/>', { status: 403 }));

    await expect(uploadToStorage(SIGNED_URL, new File(['x'], 'x.png'))).rejects.toMatchObject({
      name: 'ApiError',
      code: 'UPLOAD_FAILED',
    });
  });
});

describe('when no answer comes back', () => {
  const NO_ANSWER = { name: 'ApiError', status: 0, code: 'NETWORK_ERROR' };
  const FILE = new File(['x'], 'photo.jpg');

  /** Like a browser: a request that is given up fails. */
  const neverAnswers = (_url: string, { signal }: RequestInit) =>
    new Promise<Response>((_answer, fail) => {
      signal?.addEventListener('abort', () => fail(new DOMException('Aborted', 'AbortError')));
    });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects with ApiError and a network code instead of a bare TypeError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiGet('/api/x', 'tok')).rejects.toMatchObject(NO_ANSWER);
  });

  it.each([
    ['a request', ANSWER_TIMEOUT_MS, () => apiPost('/api/x', 'tok', {})],
    ['a request without a session', ANSWER_TIMEOUT_MS, () => apiPostPublic('/api/x')],
    ['a form with files', FILE_TIMEOUT_MS, () => apiUpload('/api/x', 'tok', new FormData())],
    ['a file to read', FILE_TIMEOUT_MS, () => apiBlob('/api/x', 'tok')],
    ['a file to keep', FILE_TIMEOUT_MS, () => uploadToStorage('https://r2.test/x', FILE)],
    ['the reminders of a school', FILE_TIMEOUT_MS, () => remindUnpaid('tok', ['i1', 'i2'])],
  ])('gives up %s that the server leaves without an answer', async (_what, patience, ask) => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(neverAnswers);
    const ended = vi.fn();
    const asked = ask().then(ended, (error: unknown) => {
      ended(error);
    });

    await vi.advanceTimersByTimeAsync(patience - 1);
    expect(ended).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await asked;
    expect(ended).toHaveBeenCalledWith(expect.objectContaining(NO_ANSWER));
  });

  it('gives a film the time to leave on a slow network, and gives it up in the end', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(neverAnswers);
    const film = new File(['x'], 'fete.mp4', { type: 'video/mp4' });
    Object.defineProperty(film, 'size', { value: 45_000_000 });
    const atOneMegabitPerSecond = (film.size * 8) / 1_000;
    const ended = vi.fn();
    const sent = uploadToStorage('https://r2.test/x', film).then(ended, (error: unknown) => {
      ended(error);
    });

    await vi.advanceTimersByTimeAsync(atOneMegabitPerSecond);
    expect(ended).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(10 * atOneMegabitPerSecond);
    await sent;
    expect(ended).toHaveBeenCalledWith(expect.objectContaining(NO_ANSWER));
  });

  it('says the same when the answer stops halfway', async () => {
    const cut = new ReadableStream({
      start: (body) => body.error(new TypeError('network error')),
    });
    fetchMock.mockImplementation(async () => new Response(cut, { status: 200 }));

    await expect(apiGet('/api/x', 'tok')).rejects.toMatchObject(NO_ANSWER);
    await expect(apiBlob('/api/x', 'tok')).rejects.toMatchObject(NO_ANSWER);
  });
});
