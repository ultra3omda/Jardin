import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAppUrl, getMobileWebUrl } from '../public-urls';

describe('public URLs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('getAppUrl', () => {
    it('defaults to the production site', () => {
      vi.stubEnv('NEXT_PUBLIC_APP_URL', '');

      expect(getAppUrl()).toBe('https://klasso.tn');
    });

    it('uses NEXT_PUBLIC_APP_URL when set', () => {
      vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://preprod.klasso.tn');

      expect(getAppUrl()).toBe('https://preprod.klasso.tn');
    });

    it('strips a trailing slash so callers can append a path', () => {
      vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://preprod.klasso.tn/');

      expect(getAppUrl()).toBe('https://preprod.klasso.tn');
    });
  });

  describe('getMobileWebUrl', () => {
    it('defaults to the production mobile web app', () => {
      vi.stubEnv('NEXT_PUBLIC_MOBILE_WEB_URL', '');

      expect(getMobileWebUrl()).toBe('https://app.klasso.tn');
    });

    it('uses NEXT_PUBLIC_MOBILE_WEB_URL when set', () => {
      vi.stubEnv('NEXT_PUBLIC_MOBILE_WEB_URL', 'https://app-preprod.klasso.tn');

      expect(getMobileWebUrl()).toBe('https://app-preprod.klasso.tn');
    });

    it('strips trailing slashes', () => {
      vi.stubEnv('NEXT_PUBLIC_MOBILE_WEB_URL', 'https://app-preprod.klasso.tn//');

      expect(getMobileWebUrl()).toBe('https://app-preprod.klasso.tn');
    });
  });
});
