/**
 * A file of the API reaches the browser through a route handler of this application. One that
 * reads the answer as text loses half of the bytes: the PDF still downloads, and shows a blank page.
 */
import { NextRequest } from 'next/server';
import { afterEach, expect, it, vi } from 'vitest';

import * as activities from '@/app/api/activities/[[...action]]/route';
import * as billing from '@/app/api/billing/[[...action]]/route';
import * as bulletins from '@/app/api/bulletins/[[...action]]/route';
import * as hr from '@/app/api/hr/[[...action]]/route';
import * as imports from '@/app/api/imports/[[...action]]/route';

vi.mock('next/headers', () => ({ headers: () => new Headers() }));

/** Every byte there is. */
const FILE = Uint8Array.from({ length: 256 }, (_, byte) => byte);
const NAME = 'inline; filename="fiche.pdf"';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['the rule the API gives', { 'cache-control': 'private, max-age=0' }, 'private, max-age=0'],
  ['no copy at all, when it gives none', {}, 'private, no-store'],
])('keeps %s for what the staff file holds', async (_, given, expected) => {
  vi.stubGlobal('fetch', async () => new Response(FILE, { headers: given as HeadersInit }));
  const asked = new NextRequest('http://localhost/api/hr/payslips/1/pdf', {
    headers: { authorization: 'Bearer token' },
  });

  const answer = await hr.GET(asked, { params: { action: ['payslips', '1', 'pdf'] } });

  expect(answer.headers.get('cache-control')).toBe(expected);
});

it.each(Object.entries({ activities, billing, bulletins, hr, imports }))(
  'keeps every byte and the name of a file of /api/%s',
  async (resource, { GET }) => {
    const headers = { 'content-type': 'application/pdf', 'content-disposition': NAME };
    vi.stubGlobal('fetch', async () => new Response(FILE, { headers }));
    const asked = new NextRequest(`http://localhost/api/${resource}/1/pdf`, {
      headers: { authorization: 'Bearer token' },
    });

    const answer = await GET(asked, { params: { action: ['1', 'pdf'] } });

    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(FILE);
    expect(answer.headers.get('content-type')).toBe('application/pdf');
    expect(answer.headers.get('content-disposition')).toBe(NAME);
  },
);
