/**
 * The two addresses that read a spreadsheet: the lists of a school, and its pupils. Each takes
 * one file and nothing beside it, up to a weight, and says so instead of failing.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const MEGABYTE = 1024 * 1024;
const HEADER = 'Prénom,Nom,Classe\n';

/** A list with no line, of exactly this many bytes. */
const listOf = (bytes: number) =>
  Buffer.concat([Buffer.from(HEADER), Buffer.alloc(bytes - Buffer.byteLength(HEADER), ' ')]);

describe('Forms of the imports (e2e)', () => {
  let harness: SchoolHarness;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('import-forms');
    director = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness.stop();
  });

  describe.each([
    { path: '/api/imports/classes', megabytes: 8, code: 'FILE_TOO_LARGE' },
    { path: '/api/students/bulk-import', megabytes: 5, code: 'CSV_TOO_LARGE' },
  ])('$path', ({ path, megabytes, code }) => {
    const send = (locale = 'fr') => harness.as(director).post(`${path}?locale=${locale}`);
    const heaviest = megabytes * MEGABYTE;

    it('reads a file up to its limit, and says the limit over it', async () => {
      const read = await send().attach('file', listOf(heaviest), 'liste.csv').expect(400);
      // Read to its end: that is how it is known to have no line.
      expect(read.body.code).toBe('EMPTY_FILE');

      const refused = await send()
        .attach('file', listOf(heaviest + 1), 'liste.csv')
        .expect(413);
      expect(refused.body).toEqual({
        code,
        message: `Ce fichier dépasse ${megabytes} Mo. Répartissez ses lignes dans plusieurs fichiers.`,
        megabytes,
      });
    });

    it.each([
      ['fr', 'Choisissez un fichier à importer.'],
      ['es', 'Elige un archivo para importar.'],
    ])('asks for one file when it gets anything else (%s)', async (locale, message) => {
      const list = Buffer.from(HEADER);
      const forms = [
        send(locale).attach('file', list, 'a.csv').attach('file', list, 'b.csv'),
        send(locale).attach('file', list, 'a.csv').field('dryRun', 'false'),
        send(locale).attach('document', list, 'a.csv'),
        send(locale).send({ file: 'a.csv' }),
        send(locale).set('Content-Type', 'multipart/mixed; boundary=x').send('--x--\r\n'),
        send(locale),
      ];

      for (const form of forms) {
        const { body } = await form.expect(400);
        expect(body).toEqual({ code: 'FILE_REQUIRED', message });
      }
    });
  });
});
