import { describe, it, expect } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isTakenAt, STORAGE_KEYS } from '../../../test/support/storage';
import { R2Service } from './r2.service';

function buildConfig(map: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string, fallback?: string) => map[key] ?? fallback,
  } as unknown as ConfigService;
}

describe('link to send a file', () => {
  const PHOTO = { contentType: 'image/png', size: 184_320 };

  const linkTo = async (key: string, file: typeof PHOTO): Promise<URL> => {
    const storage = new R2Service(
      buildConfig({
        'r2.accountId': STORAGE_KEYS.accountId,
        'r2.accessKeyId': STORAGE_KEYS.accessKeyId,
        'r2.secretAccessKey': STORAGE_KEYS.secretAccessKey,
      }),
    );
    return new URL(await storage.signedPutUrl(key, file));
  };

  it('says nothing about the content, which is not known yet', async () => {
    const link = await linkTo('students/photo.png', PHOTO);

    // The SDK would add the checksum of an empty file, which no real file has.
    expect([...link.searchParams.keys()].filter((name) => /checksum/i.test(name))).toEqual([]);
  });

  it('only takes the file it was asked for: everybody can open what is there', async () => {
    const link = await linkTo('students/photo.png', PHOTO);

    expect(link.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
  });

  it.each([
    ['the file announced', 'image/png', 184_320, true],
    ['one byte more', 'image/png', 184_321, false],
    ['a heavy one', 'image/png', 5_000_000_000, false],
    ['a web page', 'text/html', 184_320, false],
  ])('makes the storage answer for %s', async (_what, type, size, isTaken) => {
    const link = await linkTo('students/photo.png', PHOTO);

    expect(isTakenAt(link.href, { 'content-type': type, 'content-length': size })).toBe(isTaken);
  });
});

describe('R2Service', () => {
  it('isEnabled is false when env missing', () => {
    const svc = new R2Service(buildConfig({}));
    expect(svc.isEnabled()).toBe(false);
  });

  it('signedPutUrl throws when disabled', async () => {
    const svc = new R2Service(buildConfig({}));
    await expect(
      svc.signedPutUrl('a/b.png', { contentType: 'image/png', size: 1 }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('signedGetUrl throws when disabled', async () => {
    const svc = new R2Service(buildConfig({}));
    await expect(svc.signedGetUrl('a/b.png')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('putBuffer throws when disabled', async () => {
    const svc = new R2Service(buildConfig({}));
    await expect(
      svc.putBuffer('a/b.png', Buffer.from(''), 'image/png'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
