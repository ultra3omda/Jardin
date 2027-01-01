/**
 * Roll call e2e: what a teacher records is stored once, on the right pupil, and
 * the right parents are told once.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import {
  AttendanceStatus,
  StudentStatus,
  UserRole,
  type Class,
  type Student,
  type User,
} from '@prisma/client';
import { isoDateIn } from '@ecole-saas/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';
import { dayFromToday, isoDay } from './support/gradebook';

const { ABSENT, EXCUSED, LATE, PRESENT } = AttendanceStatus;

interface SheetLine {
  studentId: string;
  lastName: string;
  status: AttendanceStatus | null;
  notes: string | null;
  recordedIn: { classId: string; name: string; schoolYear: string } | null;
}

describe('Roll call (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;
  let otherSchool: ClassroomFixtures;

  let teacher: User;
  let director: User;
  let mother: User;
  let teacherToken: string;
  let directorToken: string;
  let staffToken: string;
  let motherToken: string;

  let cpA: Class;
  let cpB: Class;
  let amine: Student;
  let baya: Student;
  let chedi: Student;

  /** Each test works on its own day, so that none sees the records of another. */
  let day: string;
  let dayNumber = 0;

  beforeAll(async () => {
    harness = await AccountsHarness.start('roll-call');
    school = new ClassroomFixtures(harness, (await harness.createSchool()).id);
    otherSchool = new ClassroomFixtures(harness, (await harness.createSchool()).id);

    teacher = await harness.createAccount(school.tenantId, UserRole.TEACHER);
    director = await harness.createAccount(school.tenantId, UserRole.SCHOOL_ADMIN);
    const staff = await harness.createAccount(school.tenantId, UserRole.STAFF);
    teacherToken = (await harness.login(teacher)).accessToken;
    directorToken = (await harness.login(director)).accessToken;
    staffToken = (await harness.login(staff)).accessToken;

    cpA = await school.createClass('CP-A');
    cpB = await school.createClass('CP-B');
  });

  beforeEach(async () => {
    dayNumber += 1;
    day = `2026-10-${String(dayNumber).padStart(2, '0')}`;

    amine = await school.createPupil(cpA, { firstName: 'Amine', lastName: 'Ayari' });
    baya = await school.createPupil(cpA, { firstName: 'Baya', lastName: 'Bouzid' });
    chedi = await school.createPupil(cpA, { firstName: 'Chedi', lastName: 'Cherif' });
    mother = await harness.createAccount(school.tenantId, UserRole.PARENT);
    motherToken = (await harness.login(mother)).accessToken;
    await school.linkParent(mother.id, amine.id);

    return () => school.removePupils();
  });

  afterAll(async () => {
    await harness.stop();
  });

  const sheet = (classId: string, date = day, token = teacherToken) =>
    as(token, harness.http.get('/api/attendance/sheet').query({ classId, date }));

  const save = (
    classId: string,
    entries: { studentId: string; status: AttendanceStatus; notes?: string | null }[],
    token = teacherToken,
  ) => as(token, harness.http.post('/api/attendance/bulk')).send({ classId, date: day, entries });

  const stored = () =>
    harness.prisma.attendance.findMany({
      where: { tenantId: school.tenantId, date: new Date(day) },
      include: { student: { select: { lastName: true } } },
      orderBy: { student: { lastName: 'asc' } },
    });

  const corrections = () =>
    harness.prisma.auditLog.findMany({
      where: {
        tenantId: school.tenantId,
        action: 'attendance.corrected',
        metadata: { path: ['date'], equals: day },
      },
    });

  it('is not taken for a day that has not come', async () => {
    const entries = [{ studentId: amine.id, status: ABSENT }];
    const tomorrow = isoDay(dayFromToday(2));

    const refused = await as(teacherToken, harness.http.post('/api/attendance/bulk')).send({
      classId: cpA.id,
      date: tomorrow,
      entries,
    });

    expect([refused.status, refused.body.code]).toEqual([400, 'DAY_TO_COME']);
    expect((await sheet(cpA.id, tomorrow)).body.lastSaved).toBeNull();
    await as(teacherToken, harness.http.post('/api/attendance/bulk'))
      .send({ classId: cpA.id, date: isoDateIn('Africa/Tunis'), entries })
      .expect(201);
  });

  describe('the sheet of a class', () => {
    it('lists the current pupils of the class by name, and says who is not recorded yet', async () => {
      await school.createPupil(cpB, { lastName: 'Autre classe' });
      await school.createPupil(cpA, { lastName: 'Parti', deletedAt: new Date() });
      await school.createPupil(cpA, { lastName: 'Diplômé', status: StudentStatus.ALUMNI });
      await save(cpA.id, [{ studentId: baya.id, status: ABSENT }]).expect(201);

      const { body } = await sheet(cpA.id).expect(200);

      expect(body).toMatchObject({ classId: cpA.id, className: 'CP-A', date: day });
      expect(body.lines.map((l: SheetLine) => [l.lastName, l.status])).toEqual([
        ['Ayari', null],
        ['Bouzid', ABSENT],
        ['Cherif', null],
      ]);
    });

    it('says when it was last saved, and by whom', async () => {
      expect((await sheet(cpA.id)).body.lastSaved).toBeNull();

      await save(cpA.id, [{ studentId: amine.id, status: PRESENT }], directorToken).expect(201);

      expect((await sheet(cpA.id)).body.lastSaved).toMatchObject({
        by: `${director.firstName} ${director.lastName}`,
      });
    });

    it('keeps showing a pupil recorded that day who has left the class since', async () => {
      await save(cpA.id, [{ studentId: baya.id, status: ABSENT }]).expect(201);
      await harness.prisma.student.update({
        where: { id: baya.id },
        data: { classId: cpB.id, classroom: cpB.name },
      });

      const { body } = await sheet(cpA.id).expect(200);
      expect(body.lines.find((l: SheetLine) => l.studentId === baya.id)).toMatchObject({
        status: ABSENT,
        recordedIn: null,
      });
      // …and can still be corrected there.
      await save(cpA.id, [{ studentId: baya.id, status: LATE }]).expect(201);
    });

    it('answers 400 to a date that does not exist and 404 to a class of another school', async () => {
      const foreignClass = await otherSchool.createClass('CP-A');

      await sheet(cpA.id, 'demain').expect(400);
      await sheet(cpA.id, '2026-02-31').expect(400);
      await sheet(foreignClass.id).expect(404);
    });

    it('is readable by the staff and closed to parents', async () => {
      await sheet(cpA.id, day, staffToken).expect(200);
      await sheet(cpA.id, day, motherToken).expect(403);
      await save(cpA.id, [{ studentId: amine.id, status: ABSENT }], staffToken).expect(403);
    });
  });

  describe('saving', () => {
    it('refuses pupils of another class or another school, and then stores nothing', async () => {
      const elsewhere = await school.createPupil(cpB, { lastName: 'Voisin' });
      const foreigner = await otherSchool.createPupil(await otherSchool.createClass('CP-Y'));

      for (const intruder of [elsewhere.id, foreigner.id, 'unknown-pupil']) {
        const res = await save(cpA.id, [
          { studentId: amine.id, status: ABSENT },
          { studentId: intruder, status: PRESENT },
        ]);
        expect([res.status, res.body.code]).toEqual([400, 'STUDENT_NOT_IN_CLASS']);
      }
      expect(await stored()).toEqual([]);
    });

    it("refuses to record this year's pupils in next year's class of the same name", async () => {
      const nextYear = await school.createClass('CP-A', { schoolYear: '2027-2028' });

      const res = await save(nextYear.id, [{ studentId: amine.id, status: ABSENT }]);

      expect([res.status, res.body.code]).toEqual([400, 'STUDENT_NOT_IN_CLASS']);
    });

    it('refuses a class of another school', async () => {
      const foreignClass = await otherSchool.createClass('CP-Z');

      const res = await save(foreignClass.id, [{ studentId: amine.id, status: ABSENT }]);

      expect([res.status, res.body.code]).toEqual([404, 'CLASS_NOT_FOUND']);
    });

    it('refuses the same pupil twice in one sheet', async () => {
      await save(cpA.id, [
        { studentId: amine.id, status: ABSENT },
        { studentId: amine.id, status: PRESENT },
      ]).expect(400);
    });

    it('leaves alone, and shows, a pupil already recorded that day in another class', async () => {
      await save(cpA.id, [{ studentId: baya.id, status: ABSENT }]).expect(201);
      await harness.prisma.student.update({
        where: { id: baya.id },
        data: { classId: cpB.id, classroom: cpB.name },
      });
      const daly = await school.createPupil(cpB, { firstName: 'Daly', lastName: 'Dridi' });

      const { body: before } = await sheet(cpB.id).expect(200);
      expect(before.lines.find((l: SheetLine) => l.studentId === baya.id)).toMatchObject({
        status: ABSENT,
        recordedIn: { classId: cpA.id, name: 'CP-A' },
      });

      await save(cpB.id, [
        { studentId: baya.id, status: PRESENT },
        { studentId: daly.id, status: PRESENT },
      ]).expect(201);

      expect((await stored()).map((r) => [r.student.lastName, r.classId, r.status])).toEqual([
        ['Bouzid', cpA.id, ABSENT],
        ['Dridi', cpB.id, PRESENT],
      ]);
    });

    it('takes over a record left by a class that no longer exists', async () => {
      const mistake = await school.createClass(`Erreur ${day}`);
      await harness.prisma.student.update({
        where: { id: amine.id },
        data: { classId: mistake.id },
      });
      await save(mistake.id, [{ studentId: amine.id, status: ABSENT }]).expect(201);
      await harness.prisma.student.update({ where: { id: amine.id }, data: { classId: cpA.id } });
      await harness.prisma.class.update({
        where: { id: mistake.id },
        data: { deletedAt: new Date() },
      });

      await save(cpA.id, [{ studentId: amine.id, status: LATE }]).expect(201);

      expect((await stored()).map((r) => [r.classId, r.status])).toEqual([[cpA.id, LATE]]);
    });

    it('keeps a note typed elsewhere, unless the sheet says otherwise', async () => {
      await save(cpA.id, [
        { studentId: amine.id, status: ABSENT, notes: 'certificat médical' },
      ]).expect(201);

      await save(cpA.id, [{ studentId: amine.id, status: EXCUSED }]).expect(201);
      expect((await stored())[0]).toMatchObject({ status: EXCUSED, notes: 'certificat médical' });

      await save(cpA.id, [{ studentId: amine.id, status: EXCUSED, notes: null }]).expect(201);
      expect((await stored())[0]!.notes).toBeNull();
    });
  });

  describe('who recorded what', () => {
    const wholeClass = (statuses: AttendanceStatus[]) =>
      [amine, baya, chedi].map((pupil, i) => ({ studentId: pupil.id, status: statuses[i]! }));

    it('signs and logs only the line that changed, with its previous status and author', async () => {
      await save(cpA.id, wholeClass([ABSENT, PRESENT, PRESENT])).expect(201);
      await save(cpA.id, wholeClass([LATE, PRESENT, PRESENT]), directorToken).expect(201);

      expect((await stored()).map((r) => [r.student.lastName, r.recordedById])).toEqual([
        ['Ayari', director.id],
        ['Bouzid', teacher.id],
        ['Cherif', teacher.id],
      ]);
      const [entry, ...others] = await corrections();
      expect(others).toEqual([]);
      expect(entry).toMatchObject({
        userId: director.id,
        metadata: {
          classId: cpA.id,
          date: day,
          changes: [{ studentId: amine.id, from: ABSENT, to: LATE, previousAuthorId: teacher.id }],
        },
      });
    });

    it('never copies the text of a note into the log', async () => {
      await save(cpA.id, [{ studentId: amine.id, status: ABSENT, notes: 'varicelle' }]).expect(201);
      await save(cpA.id, [{ studentId: amine.id, status: ABSENT, notes: 'grippe' }]).expect(201);

      const [entry] = await corrections();
      expect(entry!.metadata).toMatchObject({ changes: [{ noteChanged: true }] });
      expect(JSON.stringify(entry!.metadata)).not.toMatch(/varicelle|grippe/);
    });

    it('signs and logs the correction of a single record too', async () => {
      const { body } = await save(cpA.id, [{ studentId: amine.id, status: PRESENT }]).expect(201);

      await as(directorToken, harness.http.patch(`/api/attendance/${body[0].id}`))
        .send({ status: ABSENT })
        .expect(200);

      expect((await stored())[0]).toMatchObject({ status: ABSENT, recordedById: director.id });
      expect((await corrections())[0]!.metadata).toMatchObject({
        changes: [{ studentId: amine.id, from: PRESENT, to: ABSENT, previousAuthorId: teacher.id }],
      });
    });
  });

  describe('telling the parents', () => {
    const record = (status: AttendanceStatus, token = teacherToken) =>
      save(
        cpA.id,
        [
          { studentId: amine.id, status },
          { studentId: baya.id, status: PRESENT },
        ],
        token,
      ).expect(201);

    /** Notices are sent after the answer: gives those that should not exist time to show up. */
    const settled = () => new Promise((resolve) => setTimeout(resolve, 400));

    it('tells them once of an absence, however many times the sheet is saved', async () => {
      await record(ABSENT);
      const [first] = await school.noticesReach(mother.id, 1);
      expect(first).toMatchObject({ type: 'ATTENDANCE' });
      expect(first!.title).toContain('Absence signalée');

      await record(ABSENT);
      await record(EXCUSED); // a justification is not a new absence
      // Mails leave one after the other: this one waits for those of the tests before.
      await harness.eventually(
        () => harness.mailsTo(mother.email),
        (mails) => mails.length > 0,
      );
      await settled();

      expect(await school.noticesOf(mother.id)).toHaveLength(1);
      expect(harness.mailsTo(mother.email)).toHaveLength(1);
    });

    it('tells them once when the same sheet is sent twice at the same moment', async () => {
      await Promise.all([record(ABSENT), record(ABSENT)]);
      await school.noticesReach(mother.id, 1);
      await settled();

      expect(await school.noticesOf(mother.id)).toHaveLength(1);
      expect(await stored()).toHaveLength(2);
    });

    it('tells them of a late arrival, once', async () => {
      await record(LATE);
      await record(LATE);
      const [first] = await school.noticesReach(mother.id, 1);
      await settled();

      expect(first!.title).toBe('Retard signalé pour Amine Ayari');
      expect(await school.noticesOf(mother.id)).toHaveLength(1);
    });

    it('tells them when the child is at school after all', async () => {
      await record(ABSENT);
      await school.noticesReach(mother.id, 1);
      await record(LATE);

      const [, correction] = await school.noticesReach(mother.id, 2);
      expect(correction!.title).toBe('Absence annulée pour Amine Ayari');
      expect(correction!.body).toContain('avait seulement du retard');
    });

    it('says nothing when the child is simply present', async () => {
      await record(PRESENT);
      await settled();

      expect(await school.noticesOf(mother.id)).toEqual([]);
    });

    it('tells them too when a single record is turned into an absence', async () => {
      const { body } = await record(PRESENT);
      const line = body.find((r: { studentId: string }) => r.studentId === amine.id);

      await as(teacherToken, harness.http.patch(`/api/attendance/${line.id}`))
        .send({ status: ABSENT })
        .expect(200);

      expect((await school.noticesReach(mother.id, 1))[0]!.title).toContain('Absence signalée');
    });

    it('writes to nobody else', async () => {
      const stranger = await harness.createAccount(school.tenantId, UserRole.PARENT);
      await school.linkParent(stranger.id, baya.id);

      await record(ABSENT);
      await school.noticesReach(mother.id, 1);
      await settled();

      expect(await school.noticesOf(stranger.id)).toEqual([]);
    });
  });
});
