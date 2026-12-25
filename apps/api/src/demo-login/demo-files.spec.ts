import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  FOLDERS_OF_A_SCHOOL,
  fileStore,
  removeFiles,
  reportOnFiles,
} from '../../prisma/demo/school-files';

const DEMO = { id: 'a1b2c3d4e5f6a1b2c3d4e5f6', slug: 'demo-ecole' } as const;
const PAGE = 2;

/** A storage that answers in small pages, as the real one does with a thousand files. */
class FakeStorage {
  readonly bucket = 'files';
  readonly refused = new Set<string>();
  /** What it answers to everything, when set. */
  failure: Error | null = null;

  constructor(public keys: string[]) {}

  readonly client = {
    send: (command: unknown): Promise<unknown> => {
      if (this.failure) return Promise.reject(this.failure);
      if (command instanceof ListObjectsV2Command) return Promise.resolve(this.list(command));
      if (command instanceof DeleteObjectCommand) return this.remove(command);
      throw new Error('Unexpected command');
    },
  };

  private list({ input }: ListObjectsV2Command) {
    const after = input.ContinuationToken ?? '';
    const found = this.keys.filter((key) => key.startsWith(input.Prefix ?? '') && key > after);
    const page = found.sort().slice(0, PAGE);
    return {
      Contents: page.length > 0 ? page.map((Key) => ({ Key })) : undefined,
      NextContinuationToken: found.length > PAGE ? page[PAGE - 1] : undefined,
    };
  }

  private remove({ input }: DeleteObjectCommand): Promise<unknown> {
    if (this.refused.has(input.Key ?? '')) return Promise.reject(new Error('Access Denied'));
    this.keys = this.keys.filter((key) => key !== input.Key);
    return Promise.resolve({});
  }
}

const storageWith = (keys: string[]) => new FakeStorage(keys);
const remove = (storage: FakeStorage, schools: { id: string; slug: string }[] = [DEMO]) =>
  removeFiles(storage as never, schools as never);

describe('The files that visitors sent to a demo school', () => {
  it('are all removed, and those of no other school', async () => {
    const mine = FOLDERS_OF_A_SCHOOL.flatMap((folder) =>
      ['1.jpg', '2.jpg', 'pupil/3.jpg'].map((name) => `${folder}/${DEMO.id}/${name}`),
    );
    const others = [
      'journal/f6e5d4c3b2a1f6e5d4c3b2a1/1.jpg',
      `journal/${DEMO.id}0/1.jpg`,
      `exports/${DEMO.id}/1.zip`,
      'contracts/1.pdf',
    ];
    const storage = storageWith([...mine, ...others]);

    expect(await remove(storage)).toBe(mine.length);

    expect(storage.keys.sort()).toEqual(others.sort());
  });

  it('may be none', async () => {
    expect(await remove(storageWith([]))).toBe(0);
  });

  it('are not said to be removed when the storage refused', async () => {
    const key = `journal/${DEMO.id}/1.jpg`;
    const storage = storageWith([key]);
    storage.refused.add(key);

    await expect(remove(storage)).rejects.toThrow('Access Denied');
  });

  it.each([
    { id: '', slug: 'demo-ecole' },
    { id: '..', slug: 'demo-ecole' },
    { id: DEMO.id, slug: 'une-vraie-ecole' },
  ])('are not looked for in %o', async (school) => {
    const keys = ['journal//1.jpg', `journal/${DEMO.id}/1.jpg`];
    const storage = storageWith([...keys]);

    await expect(remove(storage, [school])).rejects.toThrow('Refused');

    expect(storage.keys).toEqual(keys);
  });

  it('are in folders that this list knows, each one the API writes in', () => {
    const source = join(__dirname, '..');
    const code = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter(
      (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
    );
    const written = code.flatMap((file) =>
      [...readFileSync(join(source, file), 'utf8').matchAll(/`([a-z-]+)\/\$\{tenantId\}/g)].map(
        ([, folder]) => folder,
      ),
    );

    expect(new Set(written)).toEqual(new Set(FOLDERS_OF_A_SCHOOL));
  });
});

describe('What the log of the night says of these files', () => {
  const report = (storage: FakeStorage | null) => reportOnFiles(storage as never, [DEMO]);
  const failingWith = (name: string) => {
    const storage = storageWith([`journal/${DEMO.id}/1.jpg`]);
    storage.failure = Object.assign(new Error(name), { name });
    return storage;
  };

  it('is how many were removed', async () => {
    const storage = storageWith([`journal/${DEMO.id}/1.jpg`, `homework/${DEMO.id}/2.pdf`]);

    expect(await report(storage)).toBe('2 retirés.');
    expect(storage.keys).toEqual([]);
  });

  it('is that there is no storage, on a machine without one', async () => {
    expect(await report(null)).toMatch(/aucun stockage/);
  });

  it('is what to set when the storage refuses the key of Klasso, which is no failure of the night', async () => {
    expect(await report(failingWith('AccessDenied'))).toMatch(
      /refuse la clé.*rien n'a été retiré.*docs\/operations\/file-storage\.md/,
    );
  });

  it('is nothing when the storage does not answer: the task fails', async () => {
    await expect(report(failingWith('TimeoutError'))).rejects.toThrow('TimeoutError');
  });
});

describe('The storage of the files', () => {
  const setUp = (settings: Record<string, string>) =>
    Object.entries({
      R2_ACCOUNT_ID: 'account',
      R2_ACCESS_KEY_ID: 'key-id',
      R2_SECRET_ACCESS_KEY: ['made', 'up'].join('-'),
      ...settings,
    }).forEach(([name, value]) => vi.stubEnv(name, value));

  afterEach(() => vi.unstubAllEnvs());

  it('is not there on a machine where nobody set it up', () => {
    setUp({ R2_ACCESS_KEY_ID: '' });

    expect(fileStore()).toBeNull();
  });

  it('is the one the API puts the files of the schools in', () => {
    setUp({ R2_TENANT_ASSETS_BUCKET: 'schools' });

    expect(fileStore()?.bucket).toBe('schools');
  });
});
