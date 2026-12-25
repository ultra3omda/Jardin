/**
 * Observations e2e: who may write, change and share them, what is recorded
 * when the same one is sent twice, and when the parents hear about it.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import {
  ObservationCategory,
  UserRole,
  type Class,
  type Observation,
  type Prisma,
  type Student,
  type User,
} from '@prisma/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { R2Service } from '../src/common/r2/r2.service';
import { NotificationFanoutService } from '../src/notifications/notification-fanout.service';
import type {
  ListObservationsResponseDto,
  ObservationResponseDto,
} from '../src/observations/dto/observations.dto';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';

describe('Observations of a school (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;
  let elsewhere: ClassroomFixtures;

  let teacher: User;
  let teacherToken: string;
  let colleagueToken: string;
  let director: User;
  let directorToken: string;

  let nursery: Class;
  let stranger: Student;

  const tokenOf = async (user: User) => (await harness.login(user)).accessToken;

  beforeAll(async () => {
    harness = await AccountsHarness.start('observation-rules');
    school = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    elsewhere = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    vi.spyOn(harness.moduleRef.get(R2Service), 'signedPutUrl').mockResolvedValue(
      'https://storage.example.test/signed',
    );

    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER, {
      firstName: 'Leila',
      lastName: 'Trabelsi',
    });
    teacherToken = await tokenOf(teacher);
    colleagueToken = await tokenOf(await harness.createAccount(school.tenantId, UserRole.TEACHER));
    director = await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN);
    directorToken = await tokenOf(director);

    nursery = await school.createClass('Petite section');
    stranger = await elsewhere.createPupil(await elsewhere.createClass('Petite section'));
  });

  afterAll(async () => {
    await harness.stop();
  });

  /** A child of the nursery, with a parent of their own. */
  const childWithParent = async (firstName: string): Promise<{ child: Student; parent: User }> => {
    const child = await school.createPupil(nursery, { firstName });
    const parent = await harness.createAccount(school.tenantId, UserRole.PARENT);
    await school.linkParent(parent.id, child.id);
    return { child, parent };
  };

  const createObservation = (
    { id: studentId }: Student,
    overrides: Partial<Prisma.ObservationUncheckedCreateInput> = {},
  ): Promise<Observation> =>
    harness.prisma.observation.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        studentId,
        authorId: teacher.id,
        category: ObservationCategory.LANGAGE,
        title: 'Les couleurs',
        content: 'Reconnaît le rouge et le bleu.',
        observedAt: new Date('2026-10-14T09:00:00Z'),
        visibleToParent: false,
        ...overrides,
      },
    });

  const words = (title: string) => ({
    category: ObservationCategory.SOCIAL,
    title,
    content: 'Bonne journée.',
    observedAt: '2026-10-14T09:00:00.000Z',
  });

  const write = (body: object, token = teacherToken) =>
    as(token, harness.http.post('/api/observations')).send(body);

  const writeForGroup = (body: object) =>
    as(teacherToken, harness.http.post('/api/observations/bulk')).send(body);

  const change = (token: string, { id }: { id: string }, changes: object) =>
    as(token, harness.http.patch(`/api/observations/${id}`)).send(changes);

  const remove = (token: string, { id }: { id: string }) =>
    as(token, harness.http.delete(`/api/observations/${id}`));

  const feed = async (token: string, query: Record<string, string | number> = {}) => {
    const res = await as(token, harness.http.get('/api/observations/feed'))
      .query(query)
      .expect(200);
    return res.body as ListObservationsResponseDto;
  };

  const titled = (title: string) =>
    harness.prisma.observation.findMany({
      where: { title, tenantId: { in: [school.tenantId, elsewhere.tenantId] } },
      include: { media: true },
    });

  const stored = ({ id }: { id: string }) =>
    harness.prisma.observation.findUniqueOrThrow({ where: { id } });

  describe('writing one', () => {
    it('refuses the pupils of another school, alone or in a group, and writes nothing', async () => {
      const { child } = await childWithParent('Aya');

      const alone = await write({ ...words('Étrangère'), studentId: stranger.id }).expect(400);
      const group = await writeForGroup({
        ...words('Étrangère'),
        studentIds: [child.id, stranger.id],
      }).expect(400);

      expect(alone.body.code).toBe('STUDENT_NOT_FOUND');
      expect(group.body.code).toBe('STUDENT_NOT_FOUND');
      expect(alone.body.message).toMatch(/élève/i);
      expect(await titled('Étrangère')).toEqual([]);
    });

    it('never takes the text "false" for a yes to show it to the parents', async () => {
      const { child } = await childWithParent('Dorra');
      const kept = await createObservation(child, { title: 'Pour nous seuls' });
      const visibleToParent = 'false';

      await write({ ...words('Ambiguë'), studentId: child.id, visibleToParent }).expect(400);
      await writeForGroup({
        ...words('Ambiguë'),
        studentIds: [child.id],
        visibleToParent,
      }).expect(400);
      await change(teacherToken, kept, { visibleToParent }).expect(400);

      expect(await titled('Ambiguë')).toEqual([]);
      expect(await stored(kept)).toMatchObject({ visibleToParent: false });
    });

    it('records a group observation once for each pupil, even sent twice at the same time', async () => {
      const [aziz, baya] = [await childWithParent('Aziz'), await childWithParent('Baya')];
      const studentIds = [aziz.child.id, baya.child.id, aziz.child.id];
      const witness = await childWithParent('Témoin');

      const [first, second] = await Promise.all([
        writeForGroup({ ...words('Sortie au parc'), studentIds }),
        writeForGroup({ ...words('Sortie au parc'), studentIds }),
      ]);

      expect([first.status, second.status]).toEqual([201, 201]);
      expect(first.body).toMatchObject({ created: 2 });
      expect(second.body).toEqual(first.body);
      expect(await titled('Sortie au parc')).toHaveLength(2);
      await write({ ...words('Pour le témoin'), studentId: witness.child.id }).expect(201);
      await school.allTold(aziz.parent, baya.parent, witness.parent);
      expect(await school.noticesOf(aziz.parent.id)).toHaveLength(1);
      expect(await school.noticesOf(baya.parent.id)).toHaveLength(1);
    });

    it('takes a second identical answer for the first one, but not another day', async () => {
      const { child } = await childWithParent('Chems');
      const studentId = child.id;

      const first = await write({ ...words('Participe bien'), studentId }).expect(201);
      const again = await write({
        ...words('Participe bien'),
        studentId,
        observedAt: '2026-10-14T09:00:40.000Z',
      }).expect(201);
      const nextDay = await write({
        ...words('Participe bien'),
        studentId,
        observedAt: '2026-10-15T09:00:00.000Z',
      }).expect(201);

      expect((again.body as ObservationResponseDto).id).toBe(first.body.id);
      expect((nextDay.body as ObservationResponseDto).id).not.toBe(first.body.id);
      expect(await titled('Participe bien')).toHaveLength(2);
    });

    it('tells a family once for a group in which two of its children are', async () => {
      const { child, parent } = await childWithParent('Dina');
      const brother = await school.createPupil(nursery, { firstName: 'Elias' });
      await school.linkParent(parent.id, brother.id);
      const last = await childWithParent('Farah');

      await writeForGroup({
        ...words('Spectacle'),
        studentIds: [child.id, brother.id, last.child.id],
      }).expect(201);

      await school.allTold(parent, last.parent);
      expect(await school.noticesOf(parent.id)).toHaveLength(1);
    });

    describe('while the parents cannot be told', () => {
      afterEach(() => vi.restoreAllMocks());

      it('answers all the same', async () => {
        const fanout = harness.moduleRef.get(NotificationFanoutService);
        const tell = vi.spyOn(fanout, 'fanoutObservation').mockReturnValue(new Promise(() => {}));
        const [hana, iyed] = [await childWithParent('Hana'), await childWithParent('Iyed')];

        await writeForGroup({
          ...words('Atelier'),
          studentIds: [hana.child.id, iyed.child.id],
        }).expect(201);

        await vi.waitFor(() => expect(tell).toHaveBeenCalled());
        expect(await titled('Atelier')).toHaveLength(2);
      });
    });

    it('keeps the photos sent through the platform, for one child or for a group', async () => {
      vi.spyOn(harness.moduleRef.get(R2Service), 'signedPutUrl').mockResolvedValue(
        'https://storage.example.test/signed',
      );
      const [jad, kenza] = [await childWithParent('Jad'), await childWithParent('Kenza')];
      const slot = await as(teacherToken, harness.http.post('/api/observations/media-upload-url'))
        .send({ contentType: 'image/jpeg', size: 184_320 })
        .expect(201);
      const media = [{ kind: slot.body.kind, url: slot.body.finalUrl }];

      await write({ ...words('Pâte à modeler'), studentId: jad.child.id, media }).expect(201);
      await writeForGroup({
        ...words('Potager'),
        studentIds: [jad.child.id, kenza.child.id],
        media,
      }).expect(201);
      const refused = await write({
        ...words('Photo venue d’ailleurs'),
        studentId: jad.child.id,
        media: [{ kind: 'PHOTO', url: 'https://files.example.org/photo.jpg' }],
      }).expect(400);

      const kept = [...(await titled('Pâte à modeler')), ...(await titled('Potager'))];
      expect(kept.map((row) => row.media.map(({ url }) => url))).toEqual(
        Array(3).fill([slot.body.finalUrl]),
      );
      expect(refused.body.code).toBe('PHOTO_URL_FORBIDDEN');
      expect(await titled('Photo venue d’ailleurs')).toEqual([]);
    });

    it.each(['hier', '2026-02-30T09:00:00Z'])('refuses %s as a moment', async (observedAt) => {
      const { child } = await childWithParent('Lamis');

      await write({ ...words('Sans date'), studentId: child.id, observedAt }).expect(400);
    });
  });

  describe('changing one', () => {
    it('is for its author and the direction only', async () => {
      const { child } = await childWithParent('Malek');
      const observation = await createObservation(child, { title: 'Note de Leila' });

      const shared = await change(colleagueToken, observation, { visibleToParent: true }).expect(
        403,
      );
      await change(colleagueToken, observation, { content: 'Réécrit' }).expect(403);
      await remove(colleagueToken, observation).expect(403);

      expect(shared.body.code).toBe('NOT_OBSERVATION_AUTHOR');
      expect(shared.body.message).toMatch(/direction/i);
      expect(await stored(observation)).toMatchObject({
        visibleToParent: false,
        content: 'Reconnaît le rouge et le bleu.',
        deletedAt: null,
      });

      await change(teacherToken, observation, { title: 'Note relue' }).expect(200);
      await change(directorToken, observation, { title: 'Note de la direction' }).expect(200);
      expect((await stored(observation)).title).toBe('Note de la direction');
    });

    it('stays out of reach of the teachers when the direction wrote it', async () => {
      const { child } = await childWithParent('Nour');
      const sensitive = await createObservation(child, { authorId: director.id });

      await change(teacherToken, sensitive, { visibleToParent: true }).expect(403);

      expect((await stored(sensitive)).visibleToParent).toBe(false);
    });

    it('tells the parents once when it is shared later', async () => {
      const { child, parent } = await childWithParent('Omar');
      const observation = await createObservation(child, { title: 'Premiers mots' });
      const witness = await childWithParent('Témoin');

      await change(teacherToken, observation, { visibleToParent: true }).expect(200);
      await school.noticesReach(parent.id, 1);
      await change(teacherToken, observation, { visibleToParent: false }).expect(200);
      await change(teacherToken, observation, { visibleToParent: true }).expect(200);
      await write({ ...words('Pour le témoin'), studentId: witness.child.id }).expect(201);
      await school.noticesReach(witness.parent.id, 1);

      expect(await school.noticesOf(parent.id)).toEqual([
        expect.objectContaining({ body: 'Premiers mots' }),
      ]);
    });

    it('keeps who changed or removed it, without copying what it says', async () => {
      const { child } = await childWithParent('Pénélope');
      const observation = await createObservation(child);

      await change(directorToken, observation, {
        content: 'Reconnaît aussi le vert.',
        category: ObservationCategory.COGNITIF,
        visibleToParent: true,
      }).expect(200);
      await remove(directorToken, observation).expect(200);

      const events = await harness.prisma.auditLog.findMany({
        where: { tenantId: school.tenantId, resource: 'observation', userId: director.id },
        orderBy: { createdAt: 'asc' },
      });
      const about = events
        .filter(({ metadata }) => {
          return (metadata as { observationId?: string }).observationId === observation.id;
        })
        .map(({ action, metadata }) => ({ action, metadata }));
      const origin = {
        observationId: observation.id,
        studentId: child.id,
        authorId: teacher.id,
      };
      expect(about).toEqual([
        {
          action: 'observation.updated',
          metadata: {
            ...origin,
            fields: ['category', 'visibleToParent', 'content'],
            values: {
              category: { from: 'LANGAGE', to: 'COGNITIF' },
              visibleToParent: { from: false, to: true },
            },
          },
        },
        { action: 'observation.deleted', metadata: origin },
      ]);
    });

    it('answers the other schools that it does not exist', async () => {
      const { child } = await childWithParent('Qays');
      const observation = await createObservation(child);
      const outsider = await tokenOf(
        await harness.createAccount(elsewhere.tenantId, UserRole.SCHOOL_ADMIN),
      );

      const res = await change(outsider, observation, { title: 'Changé' }).expect(404);
      await remove(outsider, observation).expect(404);

      expect(res.body.code).toBe('OBSERVATION_NOT_FOUND');
      expect((await feed(outsider)).total).toBe(0);
    });
  });

  describe('the feed', () => {
    it('comes by pages, the last observed first, with the names and who may change what', async () => {
      const group = await school.createClass('Grande section');
      const rim = await school.createPupil(group, { firstName: 'Rim', lastName: 'Zaied' });
      for (const day of [1, 2, 3, 4, 5]) {
        await createObservation(rim, {
          title: `Jour ${day}`,
          observedAt: new Date(`2026-10-0${day}T09:00:00Z`),
          authorId: day === 5 ? director.id : teacher.id,
        });
      }

      const page1 = await feed(teacherToken, { classId: group.id, pageSize: 3 });
      const page2 = await feed(teacherToken, { classId: group.id, pageSize: 3, page: 2 });
      const ofDirection = await feed(directorToken, { studentId: rim.id });

      expect(page1.total).toBe(5);
      expect(page1.items.map(({ title }) => title)).toEqual(['Jour 5', 'Jour 4', 'Jour 3']);
      expect(page2.items.map(({ title }) => title)).toEqual(['Jour 2', 'Jour 1']);
      expect(page1.items[1]).toMatchObject({
        studentName: 'Rim Zaied',
        authorName: 'Leila Trabelsi',
      });
      expect(page1.items.map(({ canChange }) => canChange)).toEqual([false, true, true]);
      expect(ofDirection.items.every(({ canChange }) => canChange)).toBe(true);
    });

    it('can be narrowed to a category', async () => {
      const { child } = await childWithParent('Selim');
      await createObservation(child, { title: 'Court vite', category: 'MOTRICITE' });
      await createObservation(child, { title: 'Chante' });

      const { items } = await feed(teacherToken, { studentId: child.id, category: 'MOTRICITE' });

      expect(items.map(({ title }) => title)).toEqual(['Court vite']);
      await as(teacherToken, harness.http.get('/api/observations/feed'))
        .query({ category: 'SPORT' })
        .expect(400);
    });

    it('shows parents what is shared about their own children, and nothing to change', async () => {
      const { child, parent } = await childWithParent('Tasnim');
      const { child: neighbour } = await childWithParent('Yassine');
      const shared = await createObservation(child, { visibleToParent: true });
      await createObservation(child, { title: 'Entre nous' });
      await createObservation(neighbour, { visibleToParent: true });
      const token = await tokenOf(parent);

      const all = await feed(token);
      const ofNeighbour = await feed(token, { studentId: neighbour.id });

      expect(all).toMatchObject({ total: 1, items: [{ id: shared.id, canChange: false }] });
      expect(ofNeighbour).toEqual({ items: [], total: 0 });
    });

    it('is still a plain list for the phones that are not up to date', async () => {
      const { child, parent } = await childWithParent('Zeineb');
      const shared = await createObservation(child, { visibleToParent: true });

      const res = await as(await tokenOf(parent), harness.http.get('/api/observations')).expect(
        200,
      );

      expect(res.body).toEqual([expect.objectContaining({ id: shared.id, media: [] })]);
    });
  });
});
