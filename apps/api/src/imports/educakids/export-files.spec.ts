import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXPORT_FILES, readExport } from './export-files';

const PUPIL = {
  class_id: '710',
  class_label: 'Jardin 3 ans: Les Essais',
  student_id: '101',
  name: 'Testfam Sami',
  admission_number: '',
  code: 'A1',
  birth_date: '2021-03-04Z',
  phone: '20 123 456',
  sex: 'M',
};
const TEACHER = {
  Prénom: 'Mouna',
  Nom: 'Essaifam',
  Diplome: '',
  'Domaine de spécialisation': '',
  'Date de naissance': '01/02/1990',
  Email: 'mouna.essaifam@example.tn',
  'Numéro de téléphone': 20123456,
  CIN: '01234567',
};

describe('readExport', () => {
  let dir: string;

  const put = (file: string, content: unknown): Promise<void> =>
    writeFile(join(dir, file), typeof content === 'string' ? content : JSON.stringify(content));

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'educakids-'));
    await put(EXPORT_FILES.pupils, [PUPIL]);
    await put(EXPORT_FILES.teachers, [TEACHER]);
    await put(EXPORT_FILES.cash, [{ 'Espece null   null': 'Nom', col3: 'Montant' }]);
    await put(EXPORT_FILES.cheques, []);
  });

  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('reads the four files, whatever the type of their cells', async () => {
    const { pupils, teachers, cash, cheques, manifest } = await readExport(dir);

    expect(pupils).toEqual([
      {
        line: 1,
        ekId: '101',
        groupId: '710',
        groupLabel: 'Jardin 3 ans: Les Essais',
        name: 'Testfam Sami',
        birthDate: '2021-03-04',
        phone: '20 123 456',
        sex: 'M',
      },
    ]);
    expect(teachers).toEqual([
      {
        ref: 'enseignant#2',
        firstName: 'Mouna',
        lastName: 'Essaifam',
        birthDate: '1990-02-01',
        email: 'mouna.essaifam@example.tn',
        phone: '20123456',
        cin: '01234567',
      },
    ]);
    expect(cash).toHaveLength(1);
    expect(cheques).toEqual([]);
    expect(manifest).toBeNull();
  });

  it('keeps what it cannot use as missing, instead of guessing', async () => {
    await put(EXPORT_FILES.pupils, [
      { ...PUPIL, student_id: null, birth_date: 'hier', sex: 'garçon', phone: null },
      { ...PUPIL, student_id: 'Testfam' },
    ]);

    const { pupils } = await readExport(dir);

    expect(pupils).toMatchObject([
      { line: 1, ekId: null, birthDate: null, sex: null, phone: '' },
      { line: 2, ekId: null },
    ]);
  });

  it('reads the checks written with the export', async () => {
    const manifest = {
      extractedAt: '2026-12-23T10:15:00+01:00',
      groups: [{ id: '710', pupils: 1 }],
      rows: { [EXPORT_FILES.pupils]: 1 },
    };
    await put(EXPORT_FILES.manifest, manifest);

    expect((await readExport(dir)).manifest).toEqual(manifest);
  });

  it('names the file that is missing', async () => {
    await rm(join(dir, EXPORT_FILES.cash));

    await expect(readExport(dir)).rejects.toMatchObject({
      name: 'ImportRefusal',
      message: expect.stringContaining(EXPORT_FILES.cash),
    });
  });

  it.each([
    ['is cut short', '[{"name": "Testfam Sami"'],
    ['is not a list', { name: 'Testfam Sami' }],
    ['holds something else than cells', [{ name: { first: 'Testfam Sami' } }]],
  ])('names a file that %s without quoting it', async (_case, content) => {
    await put(EXPORT_FILES.pupils, content);

    const refusal = await readExport(dir).catch((error: unknown) => error);

    expect(refusal).toMatchObject({ name: 'ImportRefusal' });
    expect(String(refusal)).toContain(EXPORT_FILES.pupils);
    expect(String(refusal)).not.toMatch(/testfam|sami/i);
  });
});
