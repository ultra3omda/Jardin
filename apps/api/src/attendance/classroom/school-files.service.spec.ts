import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import type { R2Service } from '../../common/r2/r2.service';
import { SchoolFilesService } from './school-files.service';

function makeFiles(publicUrl?: string) {
  const config = {
    get: (key: string, fallback?: string) => (key === 'r2.publicUrl' ? publicUrl : fallback),
  } as unknown as ConfigService;
  const r2 = { signedPutUrl: vi.fn().mockResolvedValue('https://storage.test/signed') };
  return new SchoolFilesService(r2 as unknown as R2Service, config);
}

describe('SchoolFilesService', () => {
  it.each([undefined, 'https://assets.example.test', 'https://assets.example.test/files/'])(
    'recognises the address it gave for a new file (public address: %s)',
    async (publicUrl) => {
      const files = makeFiles(publicUrl);

      const { finalUrl } = await files.openUpload('journal/t1', 'image/png', 'png');

      expect(files.isUploaded(finalUrl, 'journal/t1')).toBe(true);
      expect(files.isUploaded(finalUrl, 'journal/t2')).toBe(false);
    },
  );

  it.each([
    ['an internal service', 'http://127.0.0.1:4000/journal/t1/a.png'],
    ['a file of the server', '/journal/t1/a.png'],
    ['a look-alike host', 'https://assets.example.test.evil.test/journal/t1/a.png'],
    ['a look-alike login', 'https://assets.example.test@evil.test/journal/t1/a.png'],
    ['a login on our own host', 'https://someone@assets.example.test/journal/t1/a.png'],
    ['another port', 'https://assets.example.test:8443/journal/t1/a.png'],
    ['no encryption', 'http://assets.example.test/journal/t1/a.png'],
    ['the files of another school', 'https://assets.example.test/journal/t2/a.png'],
    ['a school whose id starts the same', 'https://assets.example.test/journal/t10/a.png'],
    ['a way back up', 'https://assets.example.test/journal/t1/../t2/a.png'],
    ['a hidden way back up', 'https://assets.example.test/journal/t1/..%2Ft2%2Fa.png'],
    ['a parameter', 'https://assets.example.test/journal/t1/a.png?x=1'],
    ['the name used without a public address', 'r2://ecole-saas-tenant-assets/journal/t1/a.png'],
  ])('refuses %s', (_what, address) => {
    const files = makeFiles('https://assets.example.test');

    expect(() => files.assertUploaded([address], 'journal/t1')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'PHOTO_URL_FORBIDDEN' }),
      }),
    );
  });
});
