import { describe, it, expect } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { R2Service } from './r2.service';

function buildConfig(map: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string, fallback?: string) => map[key] ?? fallback,
  } as unknown as ConfigService;
}

describe('link to send a file', () => {
  const linkTo = async (key: string, contentType: string): Promise<URL> => {
    const storage = new R2Service(
      buildConfig({
        'r2.accountId': 'account',
        'r2.accessKeyId': 'key-id',
        'r2.secretAccessKey': 'secret',
      }),
    );
    return new URL(await storage.signedPutUrl(key, contentType));
  };

  it('says nothing about the content, which is not known yet', async () => {
    const link = await linkTo('students/photo.png', 'image/png');

    // The SDK would add the checksum of an empty file, which no real file has.
    expect([...link.searchParams.keys()].filter((name) => /checksum/i.test(name))).toEqual([]);
  });

  it('only takes the kind of file it was asked for: everybody can open what is there', async () => {
    const link = await linkTo('students/photo.png', 'image/png');

    expect(link.searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host');
  });
});

describe('R2Service', () => {
  it('isEnabled is false when env missing', () => {
    const svc = new R2Service(buildConfig({}));
    expect(svc.isEnabled()).toBe(false);
  });

  it('signedPutUrl throws when disabled', async () => {
    const svc = new R2Service(buildConfig({}));
    await expect(svc.signedPutUrl('a/b.png', 'image/png')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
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
