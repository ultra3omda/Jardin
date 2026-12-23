import { describe, expect, it } from 'vitest';

import { withoutPersonalData } from './error-report';

describe('withoutPersonalData', () => {
  it('keeps of a request what tells which screen failed, and in which browser', () => {
    const report = withoutPersonalData({
      request: {
        method: 'POST',
        url: 'https://klasso.tn/fr/reset-password?token=secret#top',
        query_string: 'token=secret',
        cookies: { klasso_session: 'secret' },
        data: '{"password":"secret"}',
        headers: { authorization: 'Bearer secret', 'user-agent': 'Firefox/130' },
      },
    });

    expect(report).toEqual({
      request: {
        method: 'POST',
        url: 'https://klasso.tn/fr/reset-password',
        headers: { 'User-Agent': 'Firefox/130' },
      },
    });
  });

  it('keeps of a person their identifier only', () => {
    const user = { id: 'user-1', email: 'amira@example.test', ip_address: '10.0.0.1' };

    expect(withoutPersonalData({ user })).toEqual({ user: { id: 'user-1' } });
    expect(withoutPersonalData({ user: { ip_address: '10.0.0.1' } })).toEqual({ user: {} });
  });

  it('withholds the words of a database error: they quote what was being written', () => {
    const report = withoutPersonalData({
      exception: {
        values: [
          {
            type: 'PrismaClientValidationError',
            value: 'Invalid `create()` invocation: { firstName: "Amira" }',
            stacktrace: { frames: [{ filename: '/repo/dist/students.service.js', lineno: 12 }] },
          },
          { type: 'TypeError', value: 'x is not a function' },
        ],
      },
    });

    expect(JSON.stringify(report)).not.toContain('Amira');
    expect(report.exception.values).toMatchObject([
      {
        type: 'PrismaClientValidationError',
        stacktrace: { frames: [{ filename: '/repo/dist/students.service.js', lineno: 12 }] },
      },
      { type: 'TypeError', value: 'x is not a function' },
    ]);
  });

  it.each([
    ['a search', 'GET /api/students?search=Amira&page=2 failed', 'GET /api/students failed'],
    [
      'a secret link',
      'https://klasso.tn/fr/verify-email?token=abc',
      'https://klasso.tn/fr/verify-email',
    ],
    ['an e-mail address', 'No account for amira.b+1@ecole.example.tn', 'No account for [email]'],
    ['a phone number', 'SMS to +21620123456 refused', 'SMS to [phone] refused'],
    ['a session', 'Bearer eyJhbGciOi.eyJzdWIi.c2ln expired', 'Bearer [token] expired'],
    ['a button named after somebody', 'li > button[aria-label="Retirer Amira"]', 'li > button'],
  ])('leaves out %s, wherever it is written', (_what, written, kept) => {
    const report = {
      message: written,
      contexts: { trace: { data: { 'http.url': written } } },
      spans: [{ description: written }],
      breadcrumbs: [{ category: 'fetch', data: { url: written } }],
    };

    expect(withoutPersonalData(report)).toEqual({
      message: kept,
      contexts: { trace: { data: { 'http.url': kept } } },
      spans: [{ description: kept }],
      breadcrumbs: [{ category: 'fetch', data: { url: kept } }],
    });
  });

  it('leaves out the search, the headers and the visitor noted for each request', () => {
    const data = {
      'http.route': '/api/students',
      'http.query': 'search=Amira',
      'url.query': '?search=Amira',
      'http.request.header.x_real_ip': ['10.0.0.1'],
      'http.client_ip': '10.0.0.1',
    };

    expect(withoutPersonalData({ spans: [{ data }] })).toEqual({
      spans: [{ data: { 'http.route': '/api/students' } }],
    });
  });

  it('leaves out what was written in the console', () => {
    const breadcrumbs = [
      { category: 'console', message: 'Amira' },
      { category: 'navigation', data: { from: '/fr/students', to: '/fr/classes' } },
    ];

    expect(withoutPersonalData({ breadcrumbs })).toEqual({ breadcrumbs: [breadcrumbs[1]] });
  });

  it('does not touch the names of the files, which errors are grouped by', () => {
    const frames = [
      { filename: '/repo/node_modules/.pnpm/express@4.21.2/node_modules/express/lib/router.js' },
      { filename: 'app:///_next/static/chunks/main-1a2b.js', lineno: 1, in_app: true },
    ];
    const report = { exception: { values: [{ type: 'Error', stacktrace: { frames } }] } };

    expect(withoutPersonalData(report)).toEqual(report);
  });

  it('hands the notes of the library for itself over as they are', () => {
    const sdkProcessingMetadata: Record<string, unknown> = {};
    sdkProcessingMetadata.itself = sdkProcessingMetadata;

    const report = withoutPersonalData({ sdkProcessingMetadata });

    expect(report.sdkProcessingMetadata).toBe(sdkProcessingMetadata);
  });
});
