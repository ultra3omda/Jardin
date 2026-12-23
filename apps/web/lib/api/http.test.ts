import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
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
    expect(fetchMock).toHaveBeenCalledWith('/api/x', {
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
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
  it('rejects with ApiError and a network code instead of a bare TypeError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiGet('/api/x', 'tok')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
