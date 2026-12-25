/**
 * Homework e2e: what a teacher asks of a class, who may see and change it, and
 * what becomes of it when a pupil or a class goes.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import {
  AttendanceStatus,
  SubmissionStatus,
  UserRole,
  type Class,
  type Homework,
  type Prisma,
  type Student,
  type Subject,
  type User,
} from '@prisma/client';
import { DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { R2Service } from '../src/common/r2/r2.service';
import type {
  HomeworkWithSubmissionsDto,
  ListChildHomeworkResponseDto,
  ListHomeworkResponseDto,
} from '../src/homework/dto/homework.dto';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day counted from the one it is at the school, as the database keeps it. */
function inDays(offset: number): Date {
  const today = new Date(`${isoDateIn(DEFAULT_TIME_ZONE)}T00:00:00.000Z`);
  return new Date(today.getTime() + offset * DAY_MS);
}

describe('Homework of a school (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;
  let elsewhere: ClassroomFixtures;

  let teacher: User;
  let directorToken: string;
  let teacherToken: string;
  let colleagueToken: string;

  let cpA: Class;
  let cpB: Class;
  let lina: Student;
  let maths: Subject;
  let foreignClass: Class;
  let foreignSubject: Subject;

  const tokenOf = async (user: User) => (await harness.login(user)).accessToken;

  const createSubject = (tenantId: string, name: string): Promise<Subject> =>
    harness.prisma.subject.create({ data: { id: createId(), tenantId, name } });

  beforeAll(async () => {
    harness = await AccountsHarness.start('homework');
    const timezone = DEFAULT_TIME_ZONE;
    school = new ClassroomFixtures(harness, (await harness.createSchool({ timezone })).id);
    elsewhere = new ClassroomFixtures(harness, (await harness.createSchool({ timezone })).id);
    vi.spyOn(harness.moduleRef.get(R2Service), 'signedPutUrl').mockResolvedValue(
      'https://storage.example.test/signed',
    );

    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    const colleague = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    teacherToken = await tokenOf(teacher);
    colleagueToken = await tokenOf(colleague);
    directorToken = await tokenOf(
      await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN),
    );

    cpA = await school.createClass('CP-A');
    cpB = await school.createClass('CP-B');
    await school.assignTeacher(teacher.id, cpA.id);
    await school.assignTeacher(colleague.id, cpB.id);
    lina = await school.createPupil(cpA, { firstName: 'Lina', lastName: 'Bouzid' });
    maths = await createSubject(school.tenantId, 'Mathématiques');
    foreignClass = await elsewhere.createClass('CP-A');
    foreignSubject = await createSubject(elsewhere.tenantId, 'Mathématiques');
  });

  afterAll(async () => {
    await school.removePupils();
    const tenantId = { in: [school.tenantId, elsewhere.tenantId] };
    await harness.prisma.homework.deleteMany({ where: { tenantId } });
    await harness.stop();
  });

  const createHomework = (
    { id: classId }: Class,
    overrides: Partial<Prisma.HomeworkUncheckedCreateInput> = {},
  ): Promise<Homework> =>
    harness.prisma.homework.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        classId,
        createdById: teacher.id,
        title: 'Lecture page 12',
        instructions: 'Lire le texte à voix haute.',
        dueDate: inDays(3),
        ...overrides,
      },
    });

  const handIn = async (
    { id: homeworkId }: Homework,
    { id: studentId }: Student,
    overrides: Partial<Prisma.HomeworkSubmissionUncheckedCreateInput> = {},
  ): Promise<void> => {
    await harness.prisma.homeworkSubmission.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        homeworkId,
        studentId,
        status: SubmissionStatus.SUBMITTED,
        ...overrides,
      },
    });
  };

  const stored = ({ id }: Homework): Promise<Homework> =>
    harness.prisma.homework.findUniqueOrThrow({ where: { id } });

  const list = async (token: string, query: Record<string, string | number> = {}) => {
    const res = await as(token, harness.http.get('/api/homework')).query(query).expect(200);
    return res.body as ListHomeworkResponseDto;
  };

  const open = async (token: string, { id }: Homework) => {
    const res = await as(token, harness.http.get(`/api/homework/${id}`)).expect(200);
    return res.body as HomeworkWithSubmissionsDto;
  };

  const give = (token: string, body: object) =>
    as(token, harness.http.post('/api/homework')).send({
      classId: cpA.id,
      title: 'Exercices page 42',
      instructions: 'Les numéros 1 à 5.',
      dueDate: '2026-10-15',
      ...body,
    });

  const change = (token: string, { id }: Homework, changes: object) =>
    as(token, harness.http.patch(`/api/homework/${id}`)).send(changes);

  const track = (token: string, { id }: Homework, body: object) =>
    as(token, harness.http.put(`/api/homework/${id}/submissions`)).send(body);

  const lineOf = ({ submissions }: HomeworkWithSubmissionsDto, { id }: Student) =>
    submissions.find(({ studentId }) => studentId === id);

  describe('the list', () => {
    it('comes by pages, with how many there are in all and what was handed in', async () => {
      const group = await school.createClass('CE1-A');
      const [first, second, third] = [
        await school.createPupil(group, { firstName: 'Aziz' }),
        await school.createPupil(group, { firstName: 'Baya' }),
        await school.createPupil(group, { firstName: 'Chems' }),
      ];
      await harness.prisma.homework.createMany({
        data: Array.from({ length: 29 }, (_, i) => ({
          id: createId(),
          tenantId: school.tenantId,
          classId: group.id,
          createdById: teacher.id,
          title: `Devoir ${i}`,
          instructions: 'À faire',
          dueDate: inDays(-i - 1),
        })),
      });
      const latest = await createHomework(group, { title: 'Le dernier', dueDate: inDays(5) });
      await handIn(latest, first);
      await handIn(latest, second, { status: SubmissionStatus.LATE });
      await handIn(latest, third, { status: SubmissionStatus.PENDING });

      const page1 = await list(directorToken, { classId: group.id, pageSize: 25 });
      const page2 = await list(directorToken, { classId: group.id, pageSize: 25, page: 2 });

      expect(page1.total).toBe(30);
      expect(page1.items).toHaveLength(25);
      expect(page1.items[0]).toMatchObject({
        id: latest.id,
        submissionCount: 3,
        submittedCount: 2,
      });
      expect(page1.items[1]).toMatchObject({ submissionCount: 0, submittedCount: 0 });
      expect(page2.total).toBe(30);
      expect(page2.items).toHaveLength(5);
      const seen = [...page1.items, ...page2.items].map(({ id }) => id);
      expect(new Set(seen).size).toBe(30);
    });

    it('puts the latest school year first, whatever the due dates', async () => {
      const older = await school.createClass('CM2-A', { schoolYear: '2024-2025' });
      const newer = await school.createClass('CM2-A', { schoolYear: '2025-2026' });
      const mistyped = await createHomework(older, { dueDate: new Date('2046-01-05') });
      const recent = await createHomework(newer, { dueDate: new Date('2026-01-05') });

      const { items } = await list(directorToken);

      const ids = items.map(({ id }) => id);
      expect(ids.indexOf(recent.id)).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(recent.id)).toBeLessThan(ids.indexOf(mistyped.id));
    });

    it('gives a teacher the homework of their classes and what they wrote, never the rest', async () => {
      const mine = await createHomework(cpA, { title: 'De ma classe' });
      const written = await createHomework(cpB, { title: 'Donné pendant un remplacement' });
      const theirs = await createHomework(cpA, { title: 'Des collègues' });
      const colleague = await harness.prisma.classTeacher.findFirstOrThrow({
        where: { classId: cpB.id },
      });
      const other = await createHomework(cpB, {
        title: "D'une autre classe",
        createdById: colleague.teacherUserId,
      });

      const all = (await list(teacherToken)).items.map(({ id }) => id);
      const ofOtherClass = await list(teacherToken, { classId: cpB.id });

      expect(all).toEqual(expect.arrayContaining([mine.id, written.id, theirs.id]));
      expect(all).not.toContain(other.id);
      expect(ofOtherClass).toMatchObject({ total: 1, items: [{ id: written.id }] });
      await open(teacherToken, written);
      await as(teacherToken, harness.http.get(`/api/homework/${other.id}`)).expect(403);
    });

    it('forgets the homework of a deleted class, which can still be removed', async () => {
      const mistake = await school.createClass('CE2-C');
      const orphan = await createHomework(mistake);
      await harness.prisma.class.update({
        where: { id: mistake.id },
        data: { deletedAt: new Date() },
      });

      const { items } = await list(directorToken);
      await as(directorToken, harness.http.delete(`/api/homework/${orphan.id}`)).expect(204);

      expect(items.map(({ id }) => id)).not.toContain(orphan.id);
      expect((await stored(orphan)).deletedAt).not.toBeNull();
    });
  });

  describe('what a homework is about', () => {
    it('refuses a class or a subject of another school, and writes nothing', async () => {
      const homework = await createHomework(cpA, { subjectId: maths.id });
      const count = () => harness.prisma.homework.count({ where: { title: 'Exercices page 42' } });
      const before = await count();

      const newClass = await give(directorToken, { classId: foreignClass.id }).expect(404);
      const newSubject = await give(directorToken, { subjectId: foreignSubject.id }).expect(404);
      const movedClass = await change(directorToken, homework, {
        title: 'Changé',
        classId: foreignClass.id,
      }).expect(404);
      const movedSubject = await change(directorToken, homework, {
        title: 'Changé',
        subjectId: foreignSubject.id,
      }).expect(404);

      expect([newClass.body.code, movedClass.body.code]).toEqual([
        'CLASS_NOT_FOUND',
        'CLASS_NOT_FOUND',
      ]);
      expect([newSubject.body.code, movedSubject.body.code]).toEqual([
        'SUBJECT_NOT_FOUND',
        'SUBJECT_NOT_FOUND',
      ]);
      expect(newSubject.body.message).toMatch(/matière/i);
      expect(await count()).toBe(before);
      expect(await stored(homework)).toMatchObject({
        title: 'Lecture page 12',
        classId: cpA.id,
        subjectId: maths.id,
      });
    });

    it('goes to the class chosen instead of the wrong one', async () => {
      const homework = await createHomework(cpA);

      const saved = await change(directorToken, homework, { classId: cpB.id }).expect(200);

      expect(saved.body).toMatchObject({ classId: cpB.id, className: 'CP-B' });
    });

    it('stays with its class once work has been handed in', async () => {
      const homework = await createHomework(cpA);
      await handIn(homework, lina);

      const res = await change(directorToken, homework, { classId: cpB.id }).expect(400);

      expect(res.body.code).toBe('HOMEWORK_ALREADY_TRACKED');
      expect((await stored(homework)).classId).toBe(cpA.id);
    });

    it('does not let a teacher give homework to a class they do not teach', async () => {
      const homework = await createHomework(cpA);

      const given = await give(teacherToken, { classId: cpB.id }).expect(403);
      const moved = await change(teacherToken, homework, { classId: cpB.id }).expect(403);

      expect(given.body.code).toBe('NOT_CLASS_TEACHER');
      expect(moved.body.code).toBe('NOT_CLASS_TEACHER');
    });

    it('can lose its subject and its attachment, and keep a subject deleted since', async () => {
      const music = await createSubject(school.tenantId, 'Musique');
      const homework = await createHomework(cpA, { subjectId: music.id });
      await harness.prisma.subject.update({
        where: { id: music.id },
        data: { deletedAt: new Date() },
      });

      const kept = await change(teacherToken, homework, {
        title: 'Chanson',
        subjectId: music.id,
      }).expect(200);
      const cleared = await change(teacherToken, homework, {
        subjectId: null,
        attachmentUrl: null,
      }).expect(200);

      expect(kept.body).toMatchObject({ title: 'Chanson', subjectName: 'Musique' });
      expect(cleared.body).toMatchObject({ subjectId: null, attachmentUrl: null });
    });

    it('takes as an attachment only a file sent through the platform', async () => {
      const slot = await as(teacherToken, harness.http.post('/api/homework/attachment-upload-url'))
        .send({ contentType: 'application/pdf', size: 184_320 })
        .expect(200);

      const ours = await give(teacherToken, { attachmentUrl: slot.body.finalUrl }).expect(201);
      const refused = await give(teacherToken, {
        attachmentUrl: 'https://files.example.org/devoir.pdf',
      }).expect(400);

      expect(ours.body.attachmentUrl).toBe(slot.body.finalUrl);
      expect(refused.body.code).toBe('ATTACHMENT_URL_FORBIDDEN');
    });

    it.each(['2026-02-30', '15/10/2026', '2026'])('refuses %s as a due date', async (dueDate) => {
      await give(teacherToken, { dueDate }).expect(400);
    });

    it('is due on a day, whatever the time sent with it', async () => {
      const res = await give(teacherToken, { dueDate: '2026-10-15T23:30:00+01:00' }).expect(201);

      expect(res.body.dueDate).toBe('2026-10-15T00:00:00.000Z');
    });

    it('keeps the name of whoever changes or removes it', async () => {
      const homework = await createHomework(cpA);
      const actor = await harness.prisma.user.findFirstOrThrow({
        where: { tenantId: school.tenantId, role: UserRole.SCHOOL_ADMIN },
      });

      await change(directorToken, homework, { title: 'Lecture page 14' }).expect(200);
      await as(directorToken, harness.http.delete(`/api/homework/${homework.id}`)).expect(204);

      const events = await harness.prisma.auditLog.findMany({
        where: { tenantId: school.tenantId, resource: 'homework', userId: actor.id },
        orderBy: { createdAt: 'asc' },
      });
      const about = events.filter(
        ({ metadata }) => (metadata as { homeworkId?: string }).homeworkId === homework.id,
      );
      expect(about.map(({ action }) => action)).toEqual(['homework.updated', 'homework.deleted']);
      expect(about[0]?.metadata).toMatchObject({
        fields: ['title'],
        values: { title: { from: 'Lecture page 12', to: 'Lecture page 14' } },
      });
    });
  });

  describe('what each pupil handed in', () => {
    it('keeps the comment and the day when only the status changes', async () => {
      const homework = await createHomework(cpA);
      const studentId = lina.id;
      const first = await track(teacherToken, homework, {
        studentId,
        status: SubmissionStatus.SUBMITTED,
        feedback: 'Très soigné',
      }).expect(200);

      const second = await track(teacherToken, homework, {
        studentId,
        status: SubmissionStatus.LATE,
      }).expect(200);

      const before = lineOf(first.body as HomeworkWithSubmissionsDto, lina);
      const after = lineOf(second.body as HomeworkWithSubmissionsDto, lina);
      expect(before?.submittedAt).toEqual(expect.any(String));
      expect(after).toMatchObject({
        status: SubmissionStatus.LATE,
        feedback: 'Très soigné',
        submittedAt: before?.submittedAt,
      });
    });

    it('takes the comment and the day away when asked', async () => {
      const homework = await createHomework(cpA);
      await handIn(homework, lina, { feedback: 'Pour un autre', submittedAt: new Date() });

      const res = await track(teacherToken, homework, {
        studentId: lina.id,
        status: SubmissionStatus.PENDING,
        feedback: null,
      }).expect(200);

      expect(lineOf(res.body as HomeworkWithSubmissionsDto, lina)).toMatchObject({
        status: SubmissionStatus.PENDING,
        feedback: null,
        submittedAt: null,
      });
    });

    it('says who corrected it and what it said, without copying the comment', async () => {
      const homework = await createHomework(cpA);
      await handIn(homework, lina, { feedback: 'Très soigné' });

      await track(teacherToken, homework, {
        studentId: lina.id,
        status: SubmissionStatus.LATE,
        feedback: 'À reprendre',
      }).expect(200);

      const event = await harness.prisma.auditLog.findFirstOrThrow({
        where: { tenantId: school.tenantId, action: 'homework_submission.updated' },
        orderBy: { createdAt: 'desc' },
      });
      expect(event.userId).toBe(teacher.id);
      expect(event.metadata).toEqual({
        homeworkId: homework.id,
        studentId: lina.id,
        fields: ['status', 'feedback'],
        values: { status: { from: 'SUBMITTED', to: 'LATE' } },
      });
    });

    it('refuses a pupil who is not in the class', async () => {
      const homework = await createHomework(cpA);
      const stranger = await elsewhere.createPupil(foreignClass);
      const neighbour = await school.createPupil(cpB);

      for (const { id: studentId } of [stranger, neighbour]) {
        const res = await track(teacherToken, homework, {
          studentId,
          status: SubmissionStatus.SUBMITTED,
        }).expect(400);
        expect(res.body.code).toBe('STUDENT_NOT_IN_CLASS');
      }
      const written = await harness.prisma.homeworkSubmission.count({
        where: { homeworkId: homework.id },
      });
      expect(written).toBe(0);
    });

    it('still shows the pupil who changed class, and can be corrected', async () => {
      const adam = await school.createPupil(cpA, { firstName: 'Adam', lastName: 'Zaied' });
      const homework = await createHomework(cpA);
      await handIn(homework, adam, { feedback: 'Bien' });
      await harness.prisma.student.update({
        where: { id: adam.id },
        data: { classId: cpB.id, classroom: 'CP-B' },
      });

      const opened = await open(teacherToken, homework);
      const saved = await track(teacherToken, homework, {
        studentId: adam.id,
        status: SubmissionStatus.LATE,
      }).expect(200);

      expect(lineOf(opened, adam)).toMatchObject({ feedback: 'Bien', inClass: false });
      expect(lineOf(opened, lina)).toMatchObject({ inClass: true });
      expect(lineOf(saved.body as HomeworkWithSubmissionsDto, adam)).toMatchObject({
        status: SubmissionStatus.LATE,
      });
    });
  });

  describe('what a parent sees', () => {
    let group: Class;
    let formerGroup: Class;

    beforeAll(async () => {
      group = await school.createClass('CE2-A');
      formerGroup = await school.createClass('CE2-B');
    });

    const familyOf = async (...children: Student[]): Promise<string> => {
      const parent = await harness.createAccount(school.tenantId, UserRole.PARENT);
      await school.linkParent(parent.id, ...children.map(({ id }) => id));
      return tokenOf(parent);
    };

    const childrenHomework = async (token: string, query: Record<string, number> = {}) => {
      const res = await as(token, harness.http.get('/api/homework/my-children'))
        .query(query)
        .expect(200);
      return res.body as ListChildHomeworkResponseDto;
    };

    it('is the homework of a pupil since they joined the class, and what they did before', async () => {
      const adam = await school.createPupil(group, { firstName: 'Adam', lastName: 'Zaied' });
      const token = await familyOf(adam);
      await harness.prisma.attendance.create({
        data: {
          id: createId(),
          tenantId: school.tenantId,
          studentId: adam.id,
          classId: formerGroup.id,
          date: inDays(-10),
          status: AttendanceStatus.PRESENT,
          recordedById: teacher.id,
        },
      });
      const done = await createHomework(formerGroup, { dueDate: inDays(-15) });
      await handIn(done, adam);
      const notHis = await createHomework(formerGroup, { dueDate: inDays(4) });
      const beforeHim = await createHomework(group, { dueDate: inDays(-12) });
      const missed = await createHomework(group, { dueDate: inDays(-2) });
      const tonight = await createHomework(group, { dueDate: inDays(0) });

      const { items, total } = await childrenHomework(token);

      expect(items.map(({ id }) => id)).toEqual([tonight.id, missed.id, done.id]);
      expect(total).toBe(3);
      expect(items.map(({ id }) => id)).not.toContain(notHis.id);
      expect(items.map(({ id }) => id)).not.toContain(beforeHim.id);
      expect(items[0]).toMatchObject({ status: SubmissionStatus.PENDING, recorded: false });
      expect(items[2]).toMatchObject({
        status: SubmissionStatus.SUBMITTED,
        recorded: true,
        className: 'CE2-B',
      });
    });

    it('comes by pages, one line for each child', async () => {
      const twins = await school.createClass('CE2-jumeaux');
      const ines = await school.createPupil(twins, { firstName: 'Inès' });
      const ilyes = await school.createPupil(twins, { firstName: 'Ilyes' });
      const token = await familyOf(ines, ilyes);
      for (const offset of [1, 2, 3]) await createHomework(twins, { dueDate: inDays(offset) });

      const page1 = await childrenHomework(token, { pageSize: 2 });
      const page2 = await childrenHomework(token, { pageSize: 2, page: 2 });

      expect([page1.total, page2.total]).toEqual([6, 6]);
      const lines = [...page1.items, ...page2.items].map(({ id, studentId }) => id + studentId);
      expect(new Set(lines).size).toBe(6);
      expect(page1.items.map(({ studentName }) => studentName).sort()).toEqual([
        'Ilyes Ben Ali',
        'Ilyes Ben Ali',
        'Inès Ben Ali',
        'Inès Ben Ali',
      ]);
    });

    it('leaves out the homework removed and that of a deleted class', async () => {
      const closing = await school.createClass('CE2-fermée');
      const child = await school.createPupil(closing);
      const token = await familyOf(child);
      await handIn(await createHomework(closing), child);
      await createHomework(closing, { deletedAt: new Date() });

      const before = await childrenHomework(token);
      await harness.prisma.class.update({
        where: { id: closing.id },
        data: { deletedAt: new Date() },
      });
      const after = await childrenHomework(token);

      expect(before.total).toBe(1);
      expect(after).toEqual({ items: [], total: 0 });
    });

    it('is empty for a parent whose children have no class', async () => {
      const waiting = await school.createPupil(group, { classId: null, classroom: '' });

      expect(await childrenHomework(await familyOf(waiting))).toEqual({ items: [], total: 0 });
    });
  });

  it('stays closed to the other schools', async () => {
    const homework = await createHomework(cpA);
    const director = await harness.createAccount(elsewhere.tenantId, UserRole.SCHOOL_ADMIN);
    const token = await tokenOf(director);

    await as(token, harness.http.get(`/api/homework/${homework.id}`)).expect(404);
    await change(token, homework, { title: 'Changé' }).expect(404);
    await as(token, harness.http.delete(`/api/homework/${homework.id}`)).expect(404);
    await track(token, homework, { studentId: lina.id, status: 'SUBMITTED' }).expect(404);
    expect(await list(token)).toEqual({ items: [], total: 0 });
    expect(await list(colleagueToken, { classId: cpA.id })).toMatchObject({ total: 0 });
    expect((await stored(homework)).title).toBe('Lecture page 12');
  });
});
