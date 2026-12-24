/**
 * Activities e2e: who takes part, what a parent sees of them, and how an
 * activity is corrected once people and classes have left the school.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import {
  ActivityCategory,
  AttendanceStatus,
  UserRole,
  type Activity,
  type Class,
  type Prisma,
  type Student,
  type User,
} from '@prisma/client';
import { DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  ActivityResponseDto,
  FillParticipationsResponseDto,
  ListActivitiesResponseDto,
  ParticipationResponseDto,
} from '../src/activities/dto/activity.dto';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';

describe('Activities of a school (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;

  let teacher: User;
  let mother: User;
  let directorToken: string;
  let teacherToken: string;
  let motherToken: string;
  let strangerToken: string;

  let nursery: Class;
  let otherClass: Class;
  let lina: Student;
  let omar: Student;

  beforeAll(async () => {
    harness = await AccountsHarness.start('activity-records');
    const { id } = await harness.createSchool({ timezone: DEFAULT_TIME_ZONE });
    school = new ClassroomFixtures(harness, id);
    const otherSchool = await harness.createSchool();
    const tokenOf = async (user: User) => (await harness.login(user)).accessToken;
    directorToken = await tokenOf(
      await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN),
    );
    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    teacherToken = await tokenOf(teacher);
    mother = await harness.createAccount(school.tenantId, UserRole.PARENT);
    motherToken = await tokenOf(mother);
    strangerToken = await tokenOf(
      await harness.createAccount(otherSchool.id, UserRole.SCHOOL_ADMIN),
    );

    nursery = await school.createClass('Petite section');
    otherClass = await school.createClass('Grande section');
    lina = await school.createPupil(nursery, { firstName: 'Lina', lastName: 'Bouzid' });
    omar = await school.createPupil(nursery, { firstName: 'Omar', lastName: 'Ayari' });
    await school.linkParent(mother.id, lina.id);
  });

  afterAll(async () => {
    await school.removePupils();
    await harness.stop();
  });

  const createActivity = (
    name: string,
    overrides: Partial<Prisma.ActivityUncheckedCreateInput> = {},
  ): Promise<Activity> =>
    harness.prisma.activity.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        name,
        category: ActivityCategory.ART,
        ...overrides,
      },
    });

  const enrol = async ({ id: activityId }: Activity, ...pupils: Student[]): Promise<void> => {
    await harness.prisma.activityParticipation.createMany({
      data: pupils.map(({ id: studentId }) => ({
        id: createId(),
        tenantId: school.tenantId,
        activityId,
        studentId,
      })),
    });
  };

  const takeRollCall = async (day: string, marks: [Student, AttendanceStatus][]): Promise<void> => {
    await harness.prisma.attendance.createMany({
      data: marks.map(([{ id: studentId, classId }, status]) => ({
        id: createId(),
        tenantId: school.tenantId,
        studentId,
        classId,
        date: new Date(day),
        status,
        recordedById: teacher.id,
      })),
    });
  };

  const list = async (token: string, query: Record<string, string | number> = {}) => {
    const res = await as(token, harness.http.get('/api/activities')).query(query).expect(200);
    return res.body as ListActivitiesResponseDto;
  };

  const fill = (activity: Activity, date?: string) =>
    as(
      teacherToken,
      harness.http.post(`/api/activities/${activity.id}/participations/fill-from-attendance`),
    ).query(date ? { date } : {});

  const change = (activity: Activity, changes: object, token = directorToken) =>
    as(token, harness.http.patch(`/api/activities/${activity.id}`)).send(changes);

  describe('those who take part', () => {
    it('takes the late children of the roll call as well, and says how many', async () => {
      const group = await school.createClass('Moyenne section');
      const at = (firstName: string) => school.createPupil(group, { firstName });
      const [here, late, absent, excused] = [
        await at('Aziz'),
        await at('Baya'),
        await at('Chems'),
        await at('Dina'),
      ];
      await takeRollCall('2026-10-05', [
        [here, AttendanceStatus.PRESENT],
        [late, AttendanceStatus.LATE],
        [absent, AttendanceStatus.ABSENT],
        [excused, AttendanceStatus.EXCUSED],
      ]);
      const painting = await createActivity('Peinture', { classId: group.id });

      const first = await fill(painting, '2026-10-05').expect(200);
      const again = await fill(painting, '2026-10-05').expect(200);

      const filled = first.body as FillParticipationsResponseDto;
      expect(filled).toMatchObject({ total: 2, present: 1, late: 1, added: 2 });
      expect(filled.items.map((p) => p.studentName)).toEqual(['Aziz Ben Ali', 'Baya Ben Ali']);
      expect(again.body).toMatchObject({ total: 2, added: 0 });
    });

    it('says that the roll call was not taken, instead of adding nobody', async () => {
      const painting = await createActivity('Peinture du soir', { classId: nursery.id });

      const res = await fill(painting, '2026-10-06').expect(400);

      expect(res.body).toMatchObject({ code: 'ROLL_CALL_NOT_TAKEN', date: '2026-10-06' });
      expect(res.body.message).toContain('6 octobre 2026');
    });

    it('takes the day of the school when none is given', async () => {
      const today = isoDateIn(DEFAULT_TIME_ZONE);
      await takeRollCall(today, [[lina, AttendanceStatus.PRESENT]]);
      const painting = await createActivity("Peinture d'aujourd'hui", { classId: nursery.id });

      const res = await fill(painting).expect(200);

      expect(res.body).toMatchObject({ present: 1, added: 1 });
    });

    it.each(['14/10/2026', '2026-02-30', '2026-10-14T10:00:00Z'])(
      'refuses %s as a day',
      async (date) => {
        const painting = await createActivity('Peinture libre', { classId: nursery.id });

        await fill(painting, date).expect(400);
      },
    );

    it('forgets the pupils who have left the school', async () => {
      const group = await school.createClass('Classe des départs');
      const staying = await school.createPupil(group, { firstName: 'Reste' });
      const leaving = await school.createPupil(group, { firstName: 'Part' });
      await takeRollCall('2026-10-07', [
        [staying, AttendanceStatus.PRESENT],
        [leaving, AttendanceStatus.PRESENT],
      ]);
      const theatre = await createActivity('Théâtre des départs', { classId: group.id });
      await enrol(theatre, staying, leaving);
      await harness.prisma.student.update({
        where: { id: leaving.id },
        data: { deletedAt: new Date() },
      });

      const filled = await fill(theatre, '2026-10-07').expect(200);

      expect(filled.body).toMatchObject({ total: 1, present: 1 });
      const { items } = await list(directorToken, { search: 'des départs' });
      expect(items).toEqual([expect.objectContaining({ participantCount: 1 })]);
      const participants = await as(
        directorToken,
        harness.http.get(`/api/activities/${theatre.id}/participations`),
      ).expect(200);
      expect((participants.body as ParticipationResponseDto[]).map((p) => p.studentId)).toEqual([
        staying.id,
      ]);
    });
  });

  describe('corrections', () => {
    it('can still be made once the person in charge and the class are gone', async () => {
      const gone = await harness.createAccount(school.tenantId, UserRole.TEACHER);
      const closed = await school.createClass('Classe fermée');
      const chess = await createActivity('Échecs', {
        responsibleUserId: gone.id,
        classId: closed.id,
      });
      const deletedAt = new Date();
      await harness.prisma.user.update({ where: { id: gone.id }, data: { deletedAt } });
      await harness.prisma.class.update({ where: { id: closed.id }, data: { deletedAt } });

      const { items } = await list(directorToken, { search: 'Échecs' });
      const saved = await change(chess, {
        location: 'Bibliothèque',
        responsibleUserId: gone.id,
        classId: closed.id,
      }).expect(200);

      const nobody = {
        responsibleUserId: null,
        responsibleName: null,
        classId: null,
        className: null,
      };
      expect(items).toEqual([expect.objectContaining(nobody)]);
      expect(saved.body).toMatchObject({ location: 'Bibliothèque', ...nobody });
    });

    it('still refuses a person or a class the school does not have', async () => {
      const chess = await createActivity('Échecs du midi');

      const person = await change(chess, { responsibleUserId: mother.id }).expect(400);
      const group = await change(chess, { classId: 'unknown' }).expect(400);

      expect(person.body).toMatchObject({ code: 'RESPONSIBLE_NOT_FOUND' });
      expect(person.body.message).toMatch(/responsable/i);
      expect(group.body).toMatchObject({ code: 'CLASS_NOT_FOUND' });
      expect(group.body.message).toMatch(/classe/i);
    });

    it('can take the date and the duration away', async () => {
      const outing = await createActivity('Sortie reportée', {
        scheduledAt: new Date('2026-10-14T09:00:00Z'),
        durationMin: 60,
      });

      const saved = await change(outing, { scheduledAt: null, durationMin: null }).expect(200);

      expect(saved.body).toMatchObject({ scheduledAt: null, durationMin: null });
    });

    it('keep the name of who made them', async () => {
      const outing = await createActivity('Sortie au zoo', { location: 'Tunis' });

      await change(outing, { location: 'Sousse' }, teacherToken).expect(200);
      await as(teacherToken, harness.http.delete(`/api/activities/${outing.id}`)).expect(204);

      const traces = await harness.prisma.auditLog.findMany({
        where: {
          tenantId: school.tenantId,
          metadata: { path: ['activityId'], equals: outing.id },
        },
        orderBy: { createdAt: 'asc' },
      });
      expect(traces).toEqual([
        expect.objectContaining({
          action: 'activity.updated',
          userId: teacher.id,
          metadata: expect.objectContaining({
            values: { location: { from: 'Tunis', to: 'Sousse' } },
          }),
        }),
        expect.objectContaining({ action: 'activity.deleted', userId: teacher.id }),
      ]);
    });

    it('are refused to another school', async () => {
      const outing = await createActivity('Sortie privée', { classId: nursery.id });
      const route = `/api/activities/${outing.id}`;

      await change(outing, { name: 'Piratée' }, strangerToken).expect(404);
      await as(strangerToken, harness.http.delete(route)).expect(404);
      await as(
        strangerToken,
        harness.http.post(`${route}/participations/fill-from-attendance`),
      ).expect(404);
      await as(strangerToken, harness.http.post(`${route}/participations`))
        .send({ studentId: lina.id })
        .expect(404);
      expect((await list(strangerToken)).total).toBe(0);
    });
  });

  describe('the list', () => {
    const names = (items: ActivityResponseDto[]) => items.map(({ name }) => name);

    it('gives the latest first, page by page, with the total', async () => {
      await createActivity('Liste sans date');
      await createActivity('Liste ancienne', { scheduledAt: new Date('2026-09-20T09:00:00Z') });
      await createActivity('Liste récente', { scheduledAt: new Date('2026-10-20T09:00:00Z') });

      const first = await list(teacherToken, { search: 'liste', page: 1, pageSize: 2 });
      const second = await list(teacherToken, { search: 'liste', page: 2, pageSize: 2 });

      expect([first.total, second.total]).toEqual([3, 3]);
      expect(names(first.items)).toEqual(['Liste récente', 'Liste ancienne']);
      expect(names(second.items)).toEqual(['Liste sans date']);
    });

    it('shows a parent what concerns their children, and the activities of the whole school', async () => {
      const [ofHisClass, joined, elsewhere, ofOthers] = [
        await createActivity('Parents classe', { classId: nursery.id }),
        await createActivity('Parents inscrite', { classId: otherClass.id }),
        await createActivity('Parents ailleurs', { classId: otherClass.id }),
        await createActivity('Parents entre autres'),
      ];
      await createActivity('Parents pour tous');
      await enrol(joined, lina, omar);
      await enrol(ofOthers, omar);

      const { items, total } = await list(motherToken, { search: 'parents' });

      expect(total).toBe(3);
      expect(names(items).sort()).toEqual([
        'Parents classe',
        'Parents inscrite',
        'Parents pour tous',
      ]);
      expect(items.map(({ id }) => id)).not.toContain(elsewhere.id);
      expect(items.map(({ id }) => id)).toContain(ofHisClass.id);
    });

    it('carries the report for the parents of those who took part, once it is shown to them', async () => {
      const [shown, hidden, missed] = [
        await createActivity('Bilan montré', { classId: nursery.id }),
        await createActivity('Bilan caché', { classId: nursery.id }),
        await createActivity('Bilan manqué', { classId: nursery.id }),
      ];
      await enrol(shown, lina);
      await enrol(hidden, lina);
      await enrol(missed, omar);
      for (const { id: activityId, name } of [shown, hidden, missed]) {
        await harness.prisma.activityReport.create({
          data: {
            id: createId(),
            tenantId: school.tenantId,
            activityId,
            title: name,
            summary: 'Les enfants ont adoré.',
            visibleToParent: activityId !== hidden.id,
            generatedById: teacher.id,
          },
        });
      }
      const reportsSeenBy = async (token: string) =>
        Object.fromEntries(
          (await list(token, { search: 'bilan' })).items.map(({ name, report }) => [
            name,
            report?.title ?? null,
          ]),
        );

      expect(await reportsSeenBy(motherToken)).toEqual({
        'Bilan montré': 'Bilan montré',
        'Bilan caché': null,
        'Bilan manqué': null,
      });
      expect(await reportsSeenBy(teacherToken)).toEqual({
        'Bilan montré': 'Bilan montré',
        'Bilan caché': 'Bilan caché',
        'Bilan manqué': 'Bilan manqué',
      });
    });
  });
});
