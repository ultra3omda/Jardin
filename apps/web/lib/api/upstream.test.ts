import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let incoming = new Headers();
vi.mock('next/headers', () => ({ headers: () => incoming }));

import { resolveUpstreamUrl, upstreamFetch } from './upstream';

const TARGET = 'http://api:4000/api/classes';
const VISITOR = '203.0.113.7';

function sentHeaders(fetchMock: ReturnType<typeof vi.fn>): Headers {
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  return new Headers(init.headers);
}

describe('resolveUpstreamUrl', () => {
  it('prefers the internal address of the API', () => {
    expect(resolveUpstreamUrl('http://api:4000', 'https://api.example.test', undefined)).toBe(
      'http://api:4000',
    );
  });

  it('falls back to the public address, then to the legacy variable', () => {
    expect(resolveUpstreamUrl(undefined, 'https://api.example.test', 'http://legacy:1')).toBe(
      'https://api.example.test',
    );
    expect(resolveUpstreamUrl(undefined, undefined, 'http://legacy:1')).toBe('http://legacy:1');
  });

  it('skips empty values instead of producing a relative address', () => {
    expect(resolveUpstreamUrl('', '', '')).toBe('http://localhost:4000');
    expect(resolveUpstreamUrl('', 'https://api.example.test', undefined)).toBe(
      'https://api.example.test',
    );
  });

  it('refuses an address that is not absolute http(s)', () => {
    expect(() => resolveUpstreamUrl('api:4000', undefined, undefined)).toThrow(/absolute http/);
    expect(() => resolveUpstreamUrl(undefined, '/api', undefined)).toThrow(/absolute http/);
  });
});

describe('upstreamFetch', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    incoming = new Headers();
    fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('passes on the visitor address the reverse proxy reported', async () => {
    incoming = new Headers({ 'x-forwarded-for': VISITOR });

    await upstreamFetch(TARGET, { headers: { Authorization: 'Bearer token' } });

    expect(sentHeaders(fetchMock).get('x-forwarded-for')).toBe(VISITOR);
  });

  it('passes on the browser of the visitor, which names the session in their profile', async () => {
    incoming = new Headers({ 'user-agent': 'Mozilla/5.0 Firefox/130.0' });

    await upstreamFetch(TARGET);

    expect(sentHeaders(fetchMock).get('user-agent')).toBe('Mozilla/5.0 Firefox/130.0');
  });

  it('shortens an endless user agent', async () => {
    incoming = new Headers({ 'user-agent': 'x'.repeat(10_000) });

    await upstreamFetch(TARGET);

    expect(sentHeaders(fetchMock).get('user-agent')).toHaveLength(512);
  });

  it('ignores x-real-ip, which the reverse proxy does not control', async () => {
    incoming = new Headers({ 'x-real-ip': VISITOR });

    await upstreamFetch(TARGET);

    expect(sentHeaders(fetchMock).has('x-forwarded-for')).toBe(false);
  });

  it('answers 502 instead of throwing when the API cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

    const response = await upstreamFetch(TARGET);

    expect(response.status).toBe(502);
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'The API is temporarily unavailable.',
    });
  });

  it('adds nothing when the request carries no visitor address', async () => {
    await upstreamFetch(TARGET, { headers: { Authorization: 'Bearer token' } });

    expect(sentHeaders(fetchMock).has('x-forwarded-for')).toBe(false);
  });

  it('keeps the headers, method and body the caller set', async () => {
    incoming = new Headers({ 'x-forwarded-for': VISITOR });

    await upstreamFetch(TARGET, {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: '{"name":"CP-A"}',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(url).toBe(TARGET);
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"name":"CP-A"}');
    expect(headers.get('authorization')).toBe('Bearer token');
    expect(headers.get('content-type')).toBe('application/json');
  });

  it('does not replace an address the caller forwarded itself', async () => {
    incoming = new Headers({ 'x-forwarded-for': VISITOR });

    await upstreamFetch(TARGET, { headers: { 'X-Forwarded-For': '198.51.100.9' } });

    expect(sentHeaders(fetchMock).get('x-forwarded-for')).toBe('198.51.100.9');
  });
});

describe('API proxy routes', () => {
  const apiDir = join(process.cwd(), 'app', 'api');
  /** Routes that do not call the API at all. */
  const WITHOUT_UPSTREAM = new Set(['health/route.ts']);

  function routeFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return routeFiles(path);
      return entry.name === 'route.ts' ? [path] : [];
    });
  }

  const routes = routeFiles(apiDir)
    .map((path) => ({ path, name: relative(apiDir, path).replace(/\\/g, '/') }))
    .filter((route) => !WITHOUT_UPSTREAM.has(route.name));

  it('finds the proxy routes', () => {
    expect(routes.length).toBeGreaterThan(40);
  });

  it.each(routes)('$name reaches the API through upstreamFetch', ({ path }) => {
    const source = readFileSync(path, 'utf8');

    expect(source).not.toMatch(/process\.env\.NEXT_PUBLIC_API_URL/);
    expect(source).not.toMatch(/(?<![A-Za-z.])fetch\(/);
    expect(source).not.toMatch(/globalThis\.fetch|fetch\s+\(/);
    expect(source).toContain('upstreamFetch(');
  });
});
