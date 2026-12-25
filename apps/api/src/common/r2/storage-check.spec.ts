import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';

import { isTakenAt, STORAGE_KEYS } from '../../../test/support/storage';
import { R2Service } from './r2.service';
import { checkStorage, type Space } from './storage-check';

const SITE = 'https://klasso.test';
const APP = 'https://app.klasso.test';

const FILES: Space = {
  name: 'Fichiers des écoles',
  setting: 'R2_TENANT_ASSETS_BUCKET',
  bucket: 'files',
  publicUrl: 'https://files.klasso.test/',
};
const DOCUMENTS: Space = {
  name: 'Documents privés',
  setting: 'R2_BUCKET_NAME',
  bucket: 'documents',
};

interface Settings {
  /** The spaces that the key opens. */
  opened: string[];
  /** The addresses each space takes files from. */
  origins: Record<string, string[]>;
  /** The space that the public address shows. */
  shown: string;
}

const ALL_SET: Settings = {
  opened: ['files', 'documents'],
  origins: { files: [SITE, APP], documents: [SITE, APP] },
  shown: 'files',
};

/** The storage as it answers with these settings. It keeps what it is sent. */
function storageWith(settings: Partial<Settings>): typeof fetch {
  const { opened, origins, shown } = { ...ALL_SET, ...settings };
  const kept = new Map<string, string>();
  const read = (bucket: string, path: string) => {
    const text = kept.get(bucket + path);
    return text === undefined ? new Response('', { status: 404 }) : new Response(text);
  };

  return async (input, { method = 'GET', headers, body } = {}) => {
    const url = new URL(String(input));
    if (url.host === 'files.klasso.test') return read(shown, url.pathname);

    const [bucket = ''] = url.host.split('.');
    const sent = new Headers(headers);
    const origin = sent.get('origin') ?? '';
    if (method === 'OPTIONS') {
      if (!origins[bucket]?.includes(origin)) return new Response('', { status: 403 });
      return new Response(null, {
        status: 204,
        headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'PUT' },
      });
    }
    if (!opened.includes(bucket)) {
      return new Response('<Error><Code>AccessDenied</Code></Error>', { status: 403 });
    }
    const file = {
      'content-type': sent.get('content-type') ?? '',
      'content-length': Buffer.byteLength(String(body)),
    };
    if (!isTakenAt(url.href, file)) {
      return new Response('<Error><Code>SignatureDoesNotMatch</Code></Error>', { status: 403 });
    }
    kept.set(bucket + url.pathname, String(body));
    return new Response('');
  };
}

const r2 = new R2Service(new ConfigService({ r2: STORAGE_KEYS }));

const check = (settings: Partial<Settings>, spaces = [FILES, DOCUMENTS]) =>
  checkStorage(spaces, { r2, origins: [SITE, APP], fetch: storageWith(settings) });

describe('checking the storage of the files', () => {
  it('finds nothing to set when a browser can send a file, and people read it', async () => {
    expect(await check({})).toEqual([
      { space: FILES, toSet: [] },
      { space: DOCUMENTS, toSet: [] },
    ]);
  });

  it('names the addresses whose files a space refuses', async () => {
    const [files, documents] = await check({ origins: { files: [SITE], documents: [] } });

    expect(files!.toSet).toEqual([
      `n'accepte pas les fichiers envoyés depuis ${APP} : compléter sa règle CORS.`,
    ]);
    expect(documents!.toSet).toEqual([
      `n'accepte pas les fichiers envoyés depuis ${SITE}, ${APP} : compléter sa règle CORS.`,
    ]);
  });

  it('says that the key does not open a space, in the words of the storage', async () => {
    const [files, documents] = await check({ opened: ['documents'] });

    expect(files!.toSet).toEqual([
      'refuse la clé (403 AccessDenied) : lui donner le droit « Object Read & Write » sur cet espace.',
    ]);
    expect(documents!.toSet).toEqual([]);
  });

  it('says that the public address shows another space', async () => {
    const [files] = await check({ shown: 'documents' }, [FILES]);

    expect(files!.toSet).toEqual([
      'ne se lit pas à son adresse publique (404) : R2_PUBLIC_URL doit être celle de cet espace.',
    ]);
  });

  it('says that the storage does not answer', async () => {
    const down = () => Promise.reject(new TypeError('fetch failed'));

    const [files] = await checkStorage([FILES], { r2, origins: [SITE], fetch: down });

    expect(files!.toSet).toEqual(['ne répond pas : vérifier R2_ACCOUNT_ID.']);
  });
});
