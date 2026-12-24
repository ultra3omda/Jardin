/**
 * Announcements: who reads them, from when, who corrects them.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { ConfigService } from '@nestjs/config';
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const DAY_MS = 24 * 60 * 60 * 1000;
const STORAGE = 'https://assets.klasso.test';

const inDays = (days: number): string => new Date(Date.now() + days * DAY_MS).toISOString();

describe('Announcements (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let teacher: Account;
  let staff: Account;
  let parent: Account;
  /** Sent by the form of the school. */
  let PDF: string;

  beforeAll(async () => {
    harness = await SchoolHarness.start('announcements');
    harness.accounts.moduleRef.get(ConfigService).set('r2.publicUrl', STORAGE);
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    PDF = `${STORAGE}/circulars/${school.id}/sortie.pdf`;
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER);
    staff = await harness.account(school, UserRole.STAFF);
    parent = await harness.account(school, UserRole.PARENT);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const publish = async (by: Account, data: object): Promise<{ id: string }> => {
    const { body } = await harness
      .as(by)
      .post('/api/announcements')
      .send({ body: 'Tous les détails sont dans ce message.', ...data })
      .expect(201);
    return body;
  };

  const titlesReadBy = async (reader: Account, query = ''): Promise<string[]> => {
    const { body } = await harness.as(reader).get(`/api/announcements${query}`).expect(200);
    return body.items.map(({ title }: { title: string }) => title);
  };

  describe('who reads what', () => {
    let readers: Record<string, Account>;

    beforeAll(async () => {
      await publish(direction, { title: 'À tous', audience: 'ALL' });
      await publish(direction, { title: 'Aux parents', audience: 'PARENTS' });
      await publish(direction, { title: 'Aux enseignants', audience: 'TEACHERS' });
      await publish(direction, { title: 'Au personnel', audience: 'STAFF' });
      await publish(direction, { title: 'Plus tard', audience: 'ALL', publishAt: inDays(3) });
      await publish(teacher, { title: 'Sortie de la classe', audience: 'PARENTS' });
      await publish(teacher, {
        title: 'Sortie à préparer',
        audience: 'PARENTS',
        publishAt: inDays(4),
      });
      readers = { direction, teacher, staff, parent };
    });

    it.each([
      ['parent', ['Aux parents', 'Sortie de la classe', 'À tous']],
      ['staff', ['Au personnel', 'À tous']],
      // The author keeps an eye on what they wrote, for whoever it is and before its day.
      ['teacher', ['Aux enseignants', 'Sortie de la classe', 'Sortie à préparer', 'À tous']],
      [
        'direction',
        [
          'Au personnel',
          'Aux enseignants',
          'Aux parents',
          'Plus tard',
          'Sortie de la classe',
          'Sortie à préparer',
          'À tous',
        ],
      ],
    ])('gives a %s what is meant for them, once its day has come', async (who, titles) => {
      const read = await titlesReadBy(readers[who]!);

      expect(read.sort()).toEqual([...titles].sort());
    });

    it('gives nothing to the people of another school', async () => {
      const elsewhere = await harness.openSchool();
      const otherDirection = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
      const otherParent = await harness.account(elsewhere, UserRole.PARENT);

      expect(await titlesReadBy(otherDirection)).toEqual([]);
      expect(await titlesReadBy(otherParent)).toEqual([]);
    });

    it('gives the list one page after the other, the latest first', async () => {
      const first = await harness
        .as(direction)
        .get('/api/announcements?page=1&pageSize=2')
        .expect(200);
      const last = await titlesReadBy(direction, '?page=4&pageSize=2');

      expect(first.body.items.map(({ title }: { title: string }) => title)).toEqual([
        'Sortie à préparer',
        'Plus tard',
      ]);
      expect(first.body).toMatchObject({ total: 7, page: 1, pageSize: 2 });
      expect(last).toEqual(['À tous']);
    });
  });

  describe('correcting one', () => {
    /** What the form of the web app sends, whether it creates or corrects. */
    const wholeForm = {
      title: 'Réunion de rentrée',
      body: 'Elle a lieu à 18 h.',
      audience: 'PARENTS',
      publishAt: '2026-09-01T07:00:00.000Z',
      kind: 'NEWS',
      attachmentUrl: null,
    };

    it('keeps every field of the form', async () => {
      const { id } = await publish(direction, wholeForm);

      const { body } = await harness
        .as(direction)
        .patch(`/api/announcements/${id}`)
        .send({
          ...wholeForm,
          title: 'Réunion de rentrée (nouvelle date)',
          kind: 'CIRCULAIRE',
          attachmentUrl: PDF,
        })
        .expect(200);

      expect(body).toMatchObject({
        title: 'Réunion de rentrée (nouvelle date)',
        body: 'Elle a lieu à 18 h.',
        audience: 'PARENTS',
        publishAt: '2026-09-01T07:00:00.000Z',
        kind: 'CIRCULAIRE',
        attachmentUrl: PDF,
      });
    });

    it('drops the document of a circular that becomes a simple piece of news', async () => {
      const { id } = await publish(direction, {
        ...wholeForm,
        kind: 'CIRCULAIRE',
        attachmentUrl: PDF,
      });

      const { body } = await harness
        .as(direction)
        .patch(`/api/announcements/${id}`)
        .send({ kind: 'NEWS' })
        .expect(200);

      expect(body).toMatchObject({ kind: 'NEWS', attachmentUrl: null });
    });

    it('leaves the document alone when only the text changes', async () => {
      const { id } = await publish(direction, {
        ...wholeForm,
        kind: 'CIRCULAIRE',
        attachmentUrl: PDF,
      });

      const { body } = await harness
        .as(direction)
        .patch(`/api/announcements/${id}`)
        .send({ body: 'Elle a lieu à 19 h.' })
        .expect(200);

      expect(body).toMatchObject({ kind: 'CIRCULAIRE', attachmentUrl: PDF });
    });

    it('is for its author and for the direction', async () => {
      const { id } = await publish(teacher, { title: 'Sortie au musée', audience: 'PARENTS' });
      const change = { title: 'Sortie au musée du Bardo' };

      const { body } = await harness
        .as(staff)
        .patch(`/api/announcements/${id}`)
        .send(change)
        .expect(403);
      await harness.as(staff).delete(`/api/announcements/${id}`).expect(403);
      await harness.as(teacher).patch(`/api/announcements/${id}`).send(change).expect(200);
      await harness.as(direction).delete(`/api/announcements/${id}`).expect(204);

      expect(body).toMatchObject({
        code: 'ANNOUNCEMENT_NOT_YOURS',
        message:
          "Seuls l'auteur de cette annonce et la direction peuvent la modifier ou la supprimer.",
      });
    });

    it('says when the announcement is not there any more, or is one of another school', async () => {
      const elsewhere = await harness.openSchool();
      const otherDirection = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
      const { id } = await publish(direction, { title: 'Chez nous' });
      const gone = {
        code: 'ANNOUNCEMENT_NOT_FOUND',
        message: "Cette annonce n'existe pas ou a été supprimée.",
      };

      const answers = [
        await harness.as(direction).patch('/api/announcements/gone').send({ title: 'Ici' }),
        await harness.as(direction).delete('/api/announcements/gone'),
        await harness.as(otherDirection).patch(`/api/announcements/${id}`).send({ title: 'Ici' }),
        await harness.as(otherDirection).delete(`/api/announcements/${id}`),
      ];

      expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
      for (const { body } of answers) expect(body).toMatchObject(gone);
    });
  });

  describe('what is refused', () => {
    it.each([
      [
        'a script behind the document',
        { kind: 'CIRCULAIRE', attachmentUrl: 'javascript:alert(1)' },
      ],
      [
        'a document that travels in clear',
        { kind: 'CIRCULAIRE', attachmentUrl: 'http://x.test/a.pdf' },
      ],
      ['a time without its zone', { publishAt: '2026-12-24T09:00' }],
      ['an empty date', { publishAt: '' }],
    ])('%s', async (_what, wrong) => {
      const { id } = await publish(direction, { title: 'Bonne annonce' });
      const text = { title: 'Mauvaise annonce', body: 'Texte' };

      await harness
        .as(direction)
        .post('/api/announcements')
        .send({ ...text, ...wrong })
        .expect(400);
      await harness.as(direction).patch(`/api/announcements/${id}`).send(wrong).expect(400);
    });

    it('a document that was not sent to the folder of the school', async () => {
      const elsewhere = await harness.openSchool();
      const { id } = await publish(direction, { title: 'Bonne annonce' });
      const text = { title: 'Circulaire', body: 'Texte' };

      for (const attachmentUrl of [
        'https://files.example.org/circulaire.pdf',
        `${STORAGE}/circulars/${elsewhere.id}/sortie.pdf`,
        `${STORAGE}/circulars/${school.id}/../${elsewhere.id}/sortie.pdf`,
      ]) {
        const wrong = { kind: 'CIRCULAIRE', attachmentUrl };
        const answers = [
          await harness
            .as(direction)
            .post('/api/announcements')
            .send({ ...text, ...wrong }),
          await harness.as(direction).patch(`/api/announcements/${id}`).send(wrong),
        ];
        for (const { status, body } of answers) {
          expect(status).toBe(400);
          expect(body).toMatchObject({ code: 'ATTACHMENT_URL_FORBIDDEN' });
        }
      }
    });

    it('nothing of a circular whose document was sent long ago to another place', async () => {
      const { id } = await publish(direction, {
        title: 'Ancienne',
        kind: 'CIRCULAIRE',
        attachmentUrl: PDF,
      });
      const attachmentUrl = 'https://old-storage.example.org/circulaire.pdf';
      await harness.prisma.announcement.update({ where: { id }, data: { attachmentUrl } });

      const { body } = await harness
        .as(direction)
        .patch(`/api/announcements/${id}`)
        .send({ title: 'Ancienne circulaire', kind: 'CIRCULAIRE', attachmentUrl })
        .expect(200);

      expect(body).toMatchObject({ title: 'Ancienne circulaire', attachmentUrl });
    });

    it('a circular without its document', async () => {
      const { id } = await publish(direction, { title: 'Bonne annonce' });
      const circular = { title: 'Circulaire', body: 'Texte', kind: 'CIRCULAIRE' };

      const created = await harness.as(direction).post('/api/announcements').send(circular);
      const changed = await harness
        .as(direction)
        .patch(`/api/announcements/${id}`)
        .send({ kind: 'CIRCULAIRE', attachmentUrl: null });

      for (const { status, body } of [created, changed]) {
        expect(status).toBe(400);
        expect(body).toMatchObject({
          code: 'CIRCULAR_NEEDS_DOCUMENT',
          message: 'Joignez le document PDF de la circulaire.',
        });
      }
    });
  });
});
