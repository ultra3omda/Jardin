/**
 * fetchApi / fetchApiBlob: what the rest of the app receives for each kind of
 * answer. Session renewal is covered by lib/auth/__tests__/session.test.ts.
 */
import { ApiError, NETWORK_ERROR_CODE, fetchApi, fetchApiBlob, setAccessToken } from '../client';
import i18n from '@/lib/i18n';
import { empty, installFakeApi, json, networkDown, silence } from '@/lib/test-utils/fake-api';

async function errorOf(call: Promise<unknown>): Promise<ApiError> {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

afterEach(async () => {
  setAccessToken(null);
  await i18n.changeLanguage('fr');
});

describe('fetchApi errors', () => {
  it('carries the API error code, so login can ask which school is meant', async () => {
    installFakeApi({
      'POST /api/auth/login': () =>
        json(400, {
          code: 'TENANT_SLUG_REQUIRED',
          message: 'Multiple accounts match this email. Specify tenantSlug.',
          availableTenantSlugs: ['les-jasmins', 'demo-ecole'],
        }),
    });

    const error = await errorOf(fetchApi('/api/auth/login', { method: 'POST' }, false));

    expect(error.status).toBe(400);
    expect(error.code).toBe('TENANT_SLUG_REQUIRED');
    expect(error.details?.availableTenantSlugs).toEqual(['les-jasmins', 'demo-ecole']);
  });

  it.each([
    ['fr', /plus libre/],
    ['en', /no longer free/],
    ['es', /ya no está libre/],
    ['ar', /لم يعد/],
  ])('says a refusal in the language of the app: %s', async (language, sentence) => {
    await i18n.changeLanguage(language);
    installFakeApi({
      'POST /x': () => json(409, { code: 'SLOT_NOT_AVAILABLE', message: 'Le texte du serveur.' }),
    });

    const error = await errorOf(fetchApi('/x', { method: 'POST' }, false));

    expect(error.message).toMatch(sentence);
  });

  it('reads a code that the server sent as a message', async () => {
    installFakeApi({ 'GET /x': () => json(403, { message: 'TENANT_REQUIRED' }) });

    const error = await errorOf(fetchApi('/x', {}, false));

    expect(error.code).toBe('TENANT_REQUIRED');
    expect(error.message).toMatch(/rattaché à aucun établissement/);
  });

  it('keeps the words of the server when they name something', async () => {
    const message = 'Ce palier est limité à 50 élèves.';
    installFakeApi({
      'POST /x': () => json(400, { code: 'PLAN_STUDENT_LIMIT_EXCEEDED', message }),
    });

    const error = await errorOf(fetchApi('/x', { method: 'POST' }, false));

    expect(error.message).toBe(message);
  });

  it.each([
    [400, { message: ['title must be longer than or equal to 3 characters'] }, /pas valides/],
    [400, { code: 'STUDENT_REQUIRED' }, /pas valides/],
    [401, { message: 'Unauthorized' }, /reconnectez-vous/],
    [403, { message: 'Requires one of roles: SCHOOL_ADMIN' }, /droits/],
    [404, { code: 'SOMETHING_NOT_FOUND' }, /introuvable/],
    [409, { code: 'IN_USE', message: 'IN_USE' }, /données existantes/],
    [413, { message: 'request entity too large' }, /trop volumineux/],
    [429, { message: 'ThrottlerException: Too Many Requests' }, /Patientez/],
    [500, { message: 'Internal server error' }, /ne répond pas correctement/],
    [418, null, /ne répond pas correctement/],
  ])('never shows the technical text of a %i', async (status, body, sentence) => {
    installFakeApi({ 'GET /x': () => json(status, body) });

    const error = await errorOf(fetchApi('/x', {}, false));

    expect(error.status).toBe(status);
    expect(error.message).toMatch(sentence);
    expect(error.code).toBe(body && 'code' in body ? body.code : undefined);
  });

  it('stays readable when an error has no JSON body', async () => {
    installFakeApi({ 'GET /x': () => new Response('<html>Bad gateway</html>', { status: 502 }) });

    const error = await errorOf(fetchApi('/x', {}, false));

    expect(error.status).toBe(502);
    expect(error.message).not.toBe('');
  });

  it('says in French that the network is down', async () => {
    installFakeApi({ 'GET /x': networkDown });

    const error = await errorOf(fetchApi('/x', {}, false));

    expect(error.status).toBe(0);
    expect(error.code).toBe(NETWORK_ERROR_CODE);
    expect(error.message).toContain('réseau');
  });

  it('gives up when the server accepts the connection and never answers', async () => {
    installFakeApi({ 'GET /x': silence });

    const error = await errorOf(fetchApi('/x', { timeoutMs: 20 }, false));

    expect(error.code).toBe(NETWORK_ERROR_CODE);
  });
});

describe('fetchApi answers', () => {
  it('returns the JSON body', async () => {
    installFakeApi({ 'GET /x': () => json(200, { id: 'a' }) });

    await expect(fetchApi('/x', {}, false)).resolves.toEqual({ id: 'a' });
  });

  it('returns null when a success has no body, instead of failing to parse it', async () => {
    installFakeApi({ 'GET /api/cash-register/current': () => empty(200) });

    await expect(fetchApi('/api/cash-register/current', {}, false)).resolves.toBeNull();
  });

  it('returns null for 204', async () => {
    installFakeApi({ 'DELETE /x': () => empty(204) });

    await expect(fetchApi('/x', { method: 'DELETE' }, false)).resolves.toBeNull();
  });
});

describe('fetchApi requests', () => {
  it('sends the access token only when the call is authenticated', async () => {
    const api = installFakeApi({ 'GET /x': () => empty() });
    setAccessToken('opaque-token');

    await fetchApi('/x');
    await fetchApi('/x', {}, false);

    expect(api.calls.map((call) => call.authorization)).toEqual(['Bearer opaque-token', null]);
  });

  it('announces JSON for a JSON body and lets the platform announce a form upload', async () => {
    const api = installFakeApi({ 'POST /x': () => empty() });

    await fetchApi('/x', { method: 'POST', body: JSON.stringify({ a: 1 }) }, false);
    await fetchApi('/x', { method: 'POST', body: new FormData() }, false);

    expect(api.calls.map((call) => call.contentType)).toEqual(['application/json', null]);
  });
});

describe('fetchApiBlob', () => {
  it('returns the file', async () => {
    installFakeApi({ 'GET /report.pdf': () => new Response('%PDF-1.7') });

    const file = await fetchApiBlob('/report.pdf');

    expect(await file.text()).toBe('%PDF-1.7');
  });

  it('says why a file is refused, instead of handing over an unreadable one', async () => {
    installFakeApi({
      'GET /report.pdf': () => json(404, { code: 'BULLETIN_NOT_ISSUED' }),
    });

    const error = await errorOf(fetchApiBlob('/report.pdf'));

    expect(error.status).toBe(404);
    expect(error.message).toMatch(/pas encore disponible/);
  });
});
