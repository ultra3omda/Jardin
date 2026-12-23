/**
 * Discipline e2e: an incident is recorded once, on the right day, the parents
 * hear about it once, and whoever changes it later leaves a trace.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import {
  UserRole,
  type Class,
  type DisciplineIncident,
  type Prisma,
  type Student,
  type User,
} from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  DisciplineIncidentResponseDto,
  ListDisciplineResponseDto,
} from '../src/discipline/dto/discipline.dto';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';

describe('Discipline of a school (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;
  let elsewhere: ClassroomFixtures;

  let teacher: User;
  let teacherToken: string;
  let director: User;
  let directorToken: string;
  let deputy: User;
  let deputyToken: string;

  let group: Class;
  let foreignClass: Class;
  let stranger: Student;

  const tokenOf = async (user: User) => (await harness.login(user)).accessToken;

  beforeAll(async () => {
    harness = await AccountsHarness.start('discipline-records');
    school = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    elsewhere = new ClassroomFixtures(harness, (await harness.createSchool()).id);

    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    teacherToken = await tokenOf(teacher);
    director = await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN);
    directorToken = await tokenOf(director);
    deputy = await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN);
    deputyToken = await tokenOf(deputy);

    group = await school.createClass('CM1 A');
    foreignClass = await elsewhere.createClass('CM1 A');
    stranger = await elsewhere.createPupil(foreignClass);
  });

  afterAll(async () => {
    await Promise.all([school.removePupils(), elsewhere.removePupils()]);
    await harness.stop();
  });

  /** A pupil of the class, with a parent of their own. */
  const pupilWithParent = async (firstName: string): Promise<{ pupil: Student; parent: User }> => {
    const pupil = await school.createPupil(group, { firstName });
    const parent = await harness.createAccount(school.tenantId, UserRole.PARENT);
    await school.linkParent(parent.id, pupil.id);
    return { pupil, parent };
  };

  const createIncident = (
    { id: studentId }: Student,
    overrides: Partial<Prisma.DisciplineIncidentUncheckedCreateInput> = {},
  ): Promise<DisciplineIncident> =>
    harness.prisma.disciplineIncident.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        studentId,
        type: 'MINOR',
        occurredAt: new Date('2026-10-14'),
        description: 'Bavardages répétés.',
        reportedById: teacher.id,
        ...overrides,
      },
    });

  const report = (body: object) =>
    as(teacherToken, harness.http.post('/api/discipline')).send({
      type: 'MINOR',
      occurredAt: '2026-10-14',
      description: 'Oubli du matériel.',
      ...body,
    });

  const change = (token: string, { id }: { id: string }, changes: object) =>
    as(token, harness.http.patch(`/api/discipline/${id}`)).send(changes);

  const resolve = (token: string, { id }: { id: string }, body: object = {}) =>
    as(token, harness.http.post(`/api/discipline/${id}/resolve`)).send(body);

  const list = async (token: string, query: Record<string, string | number> = {}) => {
    const res = await as(token, harness.http.get('/api/discipline')).query(query).expect(200);
    return res.body as ListDisciplineResponseDto;
  };

  const recordedAbout = ({ id: studentId }: Student) =>
    harness.prisma.disciplineIncident.findMany({ where: { studentId } });

  const traceOf = async ({ id }: { id: string }) => {
    const events = await harness.prisma.auditLog.findMany({
      where: { tenantId: school.tenantId, resource: 'discipline_incident' },
      orderBy: { createdAt: 'asc' },
    });
    return events
      .filter(({ metadata }) => (metadata as { incidentId?: string }).incidentId === id)
      .map(({ action, userId, metadata }) => ({ action, userId, metadata }));
  };

  describe('reporting an incident', () => {
    it('records it once and tells each parent once, even sent twice at the same time', async () => {
      const { pupil, parent } = await pupilWithParent('Adam');
      const father = await harness.createAccount(school.tenantId, UserRole.PARENT);
      await school.linkParent(father.id, pupil.id);
      const witness = await pupilWithParent('Témoin');

      const [first, second] = await Promise.all([
        report({ studentId: pupil.id }),
        report({ studentId: pupil.id }),
      ]);
      await report({ studentId: witness.pupil.id }).expect(201);
      await school.allTold(parent, father, witness.parent);

      expect([first.status, second.status]).toEqual([201, 201]);
      expect((second.body as DisciplineIncidentResponseDto).id).toBe(first.body.id);
      expect(await recordedAbout(pupil)).toHaveLength(1);
      expect(await school.noticesOf(parent.id)).toHaveLength(1);
      expect(await school.noticesOf(father.id)).toHaveLength(1);
    });

    it('takes what is said differently for another incident', async () => {
      const { pupil } = await pupilWithParent('Badis');

      await report({ studentId: pupil.id }).expect(201);
      await report({ studentId: pupil.id, description: 'Oubli du cahier.' }).expect(201);
      await report({ studentId: pupil.id, occurredAt: '2026-10-13' }).expect(201);

      expect(await recordedAbout(pupil)).toHaveLength(3);
    });

    it('refuses the pupils and the classes of another school, and writes nothing', async () => {
      const { pupil } = await pupilWithParent('Cyrine');

      const foreignPupil = await report({ studentId: stranger.id }).expect(404);
      const foreignGroup = await report({ studentId: pupil.id, classId: foreignClass.id }).expect(
        404,
      );

      expect(foreignPupil.body).toMatchObject({
        code: 'STUDENT_NOT_FOUND',
        message: expect.stringMatching(/élève/i),
      });
      expect(foreignGroup.body).toMatchObject({
        code: 'CLASS_NOT_FOUND',
        message: expect.stringMatching(/classe/i),
      });
      expect(await recordedAbout(stranger)).toEqual([]);
      expect(await recordedAbout(pupil)).toEqual([]);
    });

    it('keeps the day, also of the phones that send a time with it', async () => {
      const { pupil } = await pupilWithParent('Donia');

      const res = await report({
        studentId: pupil.id,
        occurredAt: '2026-10-14T00:00:00.000Z',
      }).expect(201);

      expect((res.body as DisciplineIncidentResponseDto).occurredAt).toBe('2026-10-14');
    });

    it.each(['2026-02-30', '14/10/2026', '2026', ''])('refuses "%s" as a day', async (day) => {
      const { pupil } = await pupilWithParent('Emna');

      await report({ studentId: pupil.id, occurredAt: day }).expect(400);
    });

    it('refuses an incident that says nothing', async () => {
      const { pupil } = await pupilWithParent('Fares');

      await report({ studentId: pupil.id, description: '   ' }).expect(400);
    });
  });

  describe('coming back to an incident', () => {
    it('keeps who changed or removed it, and only names what was changed', async () => {
      const { pupil } = await pupilWithParent('Ghada');
      const incident = await createIncident(pupil);

      await change(directorToken, incident, {
        type: 'MAJOR',
        occurredAt: '2026-10-14',
        description: 'Bavardages et insolence.',
        sanction: 'Convocation',
      }).expect(200);
      await change(directorToken, incident, { type: 'MAJOR' }).expect(200);
      await as(deputyToken, harness.http.delete(`/api/discipline/${incident.id}`)).expect(204);

      const origin = {
        incidentId: incident.id,
        studentId: pupil.id,
        reportedById: teacher.id,
      };
      expect(await traceOf(incident)).toEqual([
        {
          action: 'discipline.updated',
          userId: director.id,
          metadata: { ...origin, fields: ['type', 'description', 'sanction'] },
        },
        { action: 'discipline.deleted', userId: deputy.id, metadata: origin },
      ]);
    });

    it('takes a sanction back when the field is emptied', async () => {
      const { pupil } = await pupilWithParent('Hedi');
      const incident = await createIncident(pupil, { sanction: 'Retenue' });

      const kept = await change(directorToken, incident, { type: 'MAJOR' }).expect(200);
      const cleared = await change(directorToken, incident, { sanction: null }).expect(200);

      expect(kept.body.sanction).toBe('Retenue');
      expect(cleared.body.sanction).toBeNull();
    });

    it('keeps who resolved it first', async () => {
      const { pupil } = await pupilWithParent('Ines');
      const incident = await createIncident(pupil);

      const first = await resolve(directorToken, incident, {
        resolutionNote: 'Parents reçus.',
      }).expect(201);
      const again = await resolve(deputyToken, incident).expect(201);

      expect(first.body).toMatchObject({ status: 'RESOLVED', resolvedById: director.id });
      expect(again.body).toMatchObject({
        resolvedById: director.id,
        resolvedAt: first.body.resolvedAt,
        resolutionNote: 'Parents reçus.',
      });
      expect(await traceOf(incident)).toEqual([
        {
          action: 'discipline.resolved',
          userId: director.id,
          metadata: {
            incidentId: incident.id,
            studentId: pupil.id,
            reportedById: teacher.id,
            fields: ['resolutionNote'],
          },
        },
      ]);
    });

    it('answers the other schools that it does not exist', async () => {
      const { pupil } = await pupilWithParent('Jihed');
      const incident = await createIncident(pupil);
      const outsider = await tokenOf(
        await harness.createAccount(elsewhere.tenantId, UserRole.SCHOOL_ADMIN),
      );

      const res = await change(outsider, incident, { type: 'MAJOR' }).expect(404);
      await resolve(outsider, incident).expect(404);
      await as(outsider, harness.http.delete(`/api/discipline/${incident.id}`)).expect(404);

      expect(res.body).toMatchObject({
        code: 'INCIDENT_NOT_FOUND',
        message: expect.stringMatching(/incident/i),
      });
      expect(await recordedAbout(pupil)).toEqual([incident]);
    });
  });

  describe('the list', () => {
    it('comes by pages, the last first, and says how many are open and resolved', async () => {
      const { pupil } = await pupilWithParent('Kais');
      for (const day of [1, 2, 3, 4, 5]) {
        await createIncident(pupil, {
          occurredAt: new Date(`2026-10-0${day}`),
          description: `Jour ${day}`,
          status: day <= 3 ? 'RESOLVED' : 'OPEN',
        });
      }
      const studentId = pupil.id;

      const page1 = await list(directorToken, { studentId, pageSize: 3 });
      const page2 = await list(directorToken, { studentId, pageSize: 3, page: 2 });
      const open = await list(directorToken, { studentId, status: 'OPEN' });

      expect(page1.items.map(({ description }) => description)).toEqual([
        'Jour 5',
        'Jour 4',
        'Jour 3',
      ]);
      expect(page2.items.map(({ description }) => description)).toEqual(['Jour 2', 'Jour 1']);
      expect(page1).toMatchObject({ total: 5, openCount: 2, resolvedCount: 3 });
      expect(open).toMatchObject({ total: 2, openCount: 2, resolvedCount: 3 });
    });

    it('gives a parent nothing about the child of somebody else', async () => {
      const { pupil, parent } = await pupilWithParent('Lotfi');
      const { pupil: neighbour } = await pupilWithParent('Maha');
      const own = await createIncident(pupil);
      await createIncident(neighbour);
      const token = await tokenOf(parent);

      const all = await list(token);
      const ofNeighbour = await list(token, { studentId: neighbour.id });

      expect(all.items.map(({ id }) => id)).toEqual([own.id]);
      expect(all).toMatchObject({ total: 1, openCount: 1, resolvedCount: 0 });
      expect(ofNeighbour).toEqual({ items: [], total: 0, openCount: 0, resolvedCount: 0 });
    });
  });
});
