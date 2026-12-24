import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getTenantBrand } from '../brand';

const api = vi.fn<typeof fetch>();

beforeEach(() => vi.stubGlobal('fetch', api));
afterEach(() => {
  api.mockReset();
  vi.unstubAllGlobals();
});

describe('getTenantBrand', () => {
  it('gives the name and the colours of the school', async () => {
    const school = { name: 'École Les Oliviers', brand: DEFAULT_BRAND };
    api.mockResolvedValue(new Response(JSON.stringify(school)));

    expect(await getTenantBrand('les oliviers')).toEqual(school);
    expect(String(api.mock.lastCall![0])).toMatch(/\/api\/public\/tenant-brand\/les%20oliviers$/);
  });

  it('says when no school has this code', async () => {
    api.mockResolvedValue(new Response(null, { status: 404 }));

    expect(await getTenantBrand('inconnue')).toBeNull();
  });

  it.each([
    ['refuses', () => Promise.resolve(new Response(null, { status: 503 }))],
    ['is out of reach', () => Promise.reject(new TypeError('fetch failed'))],
  ])('invents no name when the API %s', async (_, answer) => {
    api.mockImplementation(answer);

    expect(await getTenantBrand('oliviers')).toEqual({ name: null, brand: DEFAULT_BRAND });
  });
});
