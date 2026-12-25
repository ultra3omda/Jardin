/**
 * Files go from the browser straight to a storage that everybody can open, at an address the API
 * signs. These tests ask for one at each place that gives them, then play the storage: it must
 * take the file that was announced, and no other.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';
import { isTakenAt, STORAGE_KEYS } from './support/storage';

const MEGABYTE = 1024 * 1024;

/** A school with what some of the addresses speak of. */
interface School {
  director: Account;
  pupilId: string;
  activityId: string;
}

interface Place {
  what: string;
  path: (school: School) => string;
  contentType: string;
  /** What is asked beside the file. */
  more?: object;
  megabytes: number;
  /** A file of another kind, which this place does not take. */
  refused: string;
}

const PHOTO = { contentType: 'image/jpeg', megabytes: 10, refused: 'application/pdf' };
const PDF = { contentType: 'application/pdf', megabytes: 20, refused: 'application/zip' };
const OBSERVATION = { path: () => '/api/observations/media-upload-url', refused: 'text/html' };
const LOOK = {
  path: () => '/api/admin/tenant/branding/upload-url',
  megabytes: 2,
  refused: 'text/html',
};

/** The places of a school, whose files everybody can open. */
const PUBLIC_PLACES: Place[] = [
  {
    ...PHOTO,
    what: 'photo of a pupil',
    path: ({ pupilId }) => `/api/students/${pupilId}/photo-upload-url`,
  },
  { ...PHOTO, what: 'photo of the day', path: () => '/api/journal/photo-upload-url' },
  {
    ...PHOTO,
    what: 'photo of an activity',
    path: ({ activityId }) => `/api/activities/${activityId}/report/photo-upload-url`,
  },
  { ...PHOTO, ...OBSERVATION, what: 'photo of an observation' },
  { ...OBSERVATION, what: 'film of an observation', contentType: 'video/mp4', megabytes: 200 },
  { ...PDF, what: 'attachment of a homework', path: () => '/api/homework/attachment-upload-url' },
  { ...PDF, what: 'circular', path: () => '/api/calendar/attachment-upload-url' },
  { ...LOOK, what: 'logo', contentType: 'image/svg+xml', more: { kind: 'logo' } },
  { ...LOOK, what: 'icon of the tabs', contentType: 'image/x-icon', more: { kind: 'favicon' } },
];
/** Sent by a sales agent, who has no school. */
const CONTRACT: Place = {
  ...PDF,
  what: 'signed contract',
  path: () => '/api/commercial/contracts/upload-url',
  more: { fileName: 'contrat.pdf' },
};

describe('Files sent to the storage (e2e)', () => {
  let harness: SchoolHarness;
  let agent: Account;
  let real: School;
  let demo: School;

  beforeAll(async () => {
    vi.stubEnv('R2_ACCOUNT_ID', STORAGE_KEYS.accountId);
    vi.stubEnv('R2_ACCESS_KEY_ID', STORAGE_KEYS.accessKeyId);
    vi.stubEnv('R2_SECRET_ACCESS_KEY', STORAGE_KEYS.secretAccessKey);
    vi.stubEnv('R2_PUBLIC_URL', 'https://files.example.test');
    harness = await SchoolHarness.start('files-sent');
    real = await openSchool(`${harness.accounts.scope}-real`);
    demo = await openSchool(`demo-${harness.accounts.scope}`);
    const user = await harness.accounts.createAccount(null, UserRole.COMMERCIAL);
    agent = { user, token: (await harness.accounts.login(user)).accessToken };
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllEnvs();
  });

  async function openSchool(slug: string): Promise<School> {
    const school = await harness.openSchool({ slug });
    const { id: pupilId } = await harness.addPupil(school, null);
    const { id: activityId } = await harness.prisma.activity.create({
      data: { id: createId(), tenantId: school.id, name: 'Sortie au parc' },
    });
    return { director: await harness.account(school, UserRole.SCHOOL_ADMIN), pupilId, activityId };
  }

  /** Asks for a link, as the director of this school or as the sales agent. */
  function ask(place: Place, file: { size?: number; contentType?: string }, school = real) {
    const who = place === CONTRACT ? agent : school.director;
    const { contentType, more } = place;
    return harness
      .as(who)
      .post(place.path(school))
      .send({ contentType, ...more, ...file });
  }

  describe.each([...PUBLIC_PLACES, CONTRACT])('$what', (place) => {
    const heaviest = place.megabytes * MEGABYTE;

    it('goes to a link that takes this file, and no other', async () => {
      const { status, body } = await ask(place, { size: heaviest });
      const isTaken = (size: number, type = place.contentType) =>
        isTakenAt(body.uploadUrl, { 'content-type': type, 'content-length': size });

      expect(status).toBeLessThan(300);
      expect(isTaken(heaviest)).toBe(true);
      expect([isTaken(heaviest + 1), isTaken(1), isTaken(heaviest, 'text/html')]).toEqual([
        false,
        false,
        false,
      ]);
    });

    it('has no link when it is too heavy', async () => {
      const { body } = await ask(place, { size: heaviest + 1 }).expect(413);

      expect(body).toEqual({
        code: 'UPLOAD_TOO_LARGE',
        message: `Ce fichier dépasse ${place.megabytes} Mo. Choisissez-en un plus léger.`,
        megabytes: place.megabytes,
      });
    });

    it('has none either without a weight, or with one that means nothing', async () => {
      const { body } = await ask(place, {}).expect(400);
      expect(body).toMatchObject({ code: 'UPLOAD_SIZE_MISSING' });
      expect((await ask(place, { size: 0 }).expect(400)).body).toMatchObject({
        code: 'UPLOAD_EMPTY',
      });

      for (const size of [-1, 1.5, Number.NaN]) {
        const answer = await ask(place, { size }).expect(400);
        expect(answer.body.uploadUrl).toBeUndefined();
      }
    });

    it('is of the kind this place takes', async () => {
      const { body } = await ask(place, { size: 1, contentType: place.refused }).expect(400);

      expect(body.uploadUrl).toBeUndefined();
    });

    it.each(['constructor', 'toString', '__proto__'])(
      'has a kind that exists, not %s',
      async (kind) => {
        const { status, body } = await ask(place, { size: 1, contentType: kind });

        expect([status, body.uploadUrl]).toEqual([400, undefined]);
      },
    );
  });

  describe('from a demo school, which anybody enters without a password', () => {
    it.each(PUBLIC_PLACES)('takes no $what', async (place) => {
      const { body } = await ask(place, { size: 1 }, demo).expect(403);

      expect(body).toEqual({
        code: 'DEMO_TAKES_NO_FILE',
        message:
          "Cette école de démonstration n'accepte pas de fichiers. Dans la vôtre, vous pourrez en ajouter.",
      });
    });

    it('goes by the school of whoever is signed in, whatever the request says', async () => {
      const place = PUBLIC_PLACES[1]!;
      const pretending = { size: 1, tenantId: real.director.user.tenantId };

      expect((await ask(place, pretending, demo)).body.uploadUrl).toBeUndefined();
      // The address of a pupil of the real school, asked for by the visitor of the demo.
      await harness
        .as(demo.director)
        .post(`/api/students/${real.pupilId}/photo-upload-url`)
        .send({ contentType: 'image/jpeg', size: 1 })
        .expect(404);
    });
  });
});
