import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import type { DemoSchoolsService } from '../../common/demo/demo-schools.service';
import type { R2Service } from '../../common/r2/r2.service';
import { SchoolFilesService } from './school-files.service';

const MEGABYTE = 1024 * 1024;
const DEMO_SCHOOL = 'demo-school';
const JOURNAL = { tenantId: 't1', folder: 'journal/t1' };
const PHOTO = { contentType: 'image/png', size: 184_320 };

function setUp(publicUrl?: string) {
  const config = {
    get: (key: string, fallback?: string) => (key === 'r2.publicUrl' ? publicUrl : fallback),
  } as unknown as ConfigService;
  const signedPutUrl = vi.fn().mockResolvedValue('https://storage.test/signed');
  const demoSchools = { isDemo: (tenantId: string) => Promise.resolve(tenantId === DEMO_SCHOOL) };
  const files = new SchoolFilesService(
    { signedPutUrl } as unknown as R2Service,
    config,
    demoSchools as unknown as DemoSchoolsService,
  );
  return { files, signedPutUrl };
}
const makeFiles = (publicUrl?: string) => setUp(publicUrl).files;

/** What a refused person receives. */
const refusedWith = (code: string, status: number) =>
  expect.objectContaining({ status, response: expect.objectContaining({ code }) });

describe('SchoolFilesService', () => {
  it('opens a place for this very file: its type and its weight are in the link', async () => {
    const { files, signedPutUrl } = setUp();

    await files.openUpload(JOURNAL, PHOTO, { extension: 'png', kind: 'photo' });

    const key = expect.stringMatching(/^journal\/t1\/[a-z0-9]+\.png$/);
    expect(signedPutUrl.mock.calls).toEqual([[key, PHOTO, 300, 'ecole-saas-tenant-assets']]);
  });

  it.each([
    ['too heavy a file', { ...PHOTO, size: 10 * MEGABYTE + 1 }, 'UPLOAD_TOO_LARGE', 413],
    ['a file whose weight is not said', { contentType: 'image/png' }, 'UPLOAD_SIZE_MISSING', 400],
    ['an empty file', { ...PHOTO, size: 0 }, 'UPLOAD_EMPTY', 400],
    ['a film', { ...PHOTO, contentType: 'video/mp4' }, 'PHOTO_CONTENT_TYPE_FORBIDDEN', 400],
  ])('opens no place for %s among the photos', async (_what, file, code, status) => {
    const { files, signedPutUrl } = setUp();
    const open = async () => files.openPhotoUpload(JOURNAL, file);

    await expect(open()).rejects.toEqual(refusedWith(code, status));
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it('opens none in a demo school, which anybody enters without a password', async () => {
    const { files, signedPutUrl } = setUp();
    const place = { tenantId: DEMO_SCHOOL, folder: `journal/${DEMO_SCHOOL}` };

    for (const file of [
      PHOTO,
      { ...PHOTO, size: 10 * MEGABYTE + 1 },
      { contentType: 'image/png' },
    ]) {
      await expect(files.openPhotoUpload(place, file)).rejects.toEqual(
        refusedWith('DEMO_TAKES_NO_FILE', 403),
      );
    }
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it.each([undefined, 'https://assets.example.test', 'https://assets.example.test/files/'])(
    'recognises the address it gave for a new file (public address: %s)',
    async (publicUrl) => {
      const files = makeFiles(publicUrl);

      const { finalUrl } = await files.openPhotoUpload(JOURNAL, PHOTO);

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
