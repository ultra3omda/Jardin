/**
 * G7 — End-of-year promotion: what the preview says, what the commit writes, how
 * it is undone, and that no other school is ever touched (R10).
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { type Class, type Student, StudentStatus, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const FROM_YEAR = currentSchoolYear();
const TO_YEAR = schoolYearFrom(FROM_YEAR, 1);
const YEARS = { fromYear: FROM_YEAR, toYear: TO_YEAR };
const GRADUATED = 'GRADUATED';

describe('Class promotion (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let cpA: Class;
  let cpB: Class;
  let ce1: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('promotion');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN, {
      firstName: 'Leïla',
      lastName: 'Trabelsi',
    });
    cpA = await harness.addClass(school, { name: 'CP-A' });
    cpB = await harness.addClass(school, { name: 'CP-B' });
    ce1 = await harness.addClass(school, { name: 'CE1-A', level: 'CE1', schoolYear: TO_YEAR });
  });

  afterAll(async () => {
    await harness.stop();
  });

  // ── Preview ────────────────────────────────────────────────────────────────

  it('previews without writing anything', async () => {
    const pupil = await harness.addPupil(school, cpA);
    await harness.addPupil(school, cpA);

    const { body } = await preview({ [cpA.id]: ce1.id }).expect(201);

    expect(body.total).toBe(2);
    expect(body.plan).toContainEqual({
      fromClassId: cpA.id,
      fromClassName: 'CP-A',
      studentCount: 2,
      action: 'PROMOTE',
      toClassId: ce1.id,
      toClassName: 'CE1-A',
      isTargetMissing: false,
    });
    expect(await reload(pupil)).toEqual(pupil);
  });

  it('lists the pupils who would be left behind, and why', async () => {
    const deleted = { deletedAt: new Date(), name: 'CE1-C (supprimée)' };
    const closedClass = await harness.addClass(school, deleted);
    const older = await harness.addClass(school, { schoolYear: schoolYearFrom(FROM_YEAR, -1) });
    await harness.addPupil(school, cpA, { firstName: 'Promu' });
    await harness.addPupil(school, ce1, { firstName: 'Arrivé' });
    await harness.addPupil(school, null, { firstName: 'Sorti', status: StudentStatus.ALUMNI });
    await harness.addPupil(school, null, { firstName: 'Sans classe' });
    await harness.addPupil(school, closedClass, { firstName: 'Classe supprimée' });
    await harness.addPupil(school, older, { firstName: 'Oublié' });
    const ignored = await harness.addPupil(school, cpB, { firstName: 'Ignoré' });

    const { body } = await preview({ [cpA.id]: ce1.id }).expect(201);

    const reasons = body.leftBehind.map((pupil: { firstName: string; reason: string }) => [
      pupil.firstName,
      pupil.reason,
    ]);
    expect(new Map(reasons)).toEqual(
      new Map([
        ['Sans classe', 'NO_CLASS'],
        ['Classe supprimée', 'CLASS_DELETED'],
        ['Oublié', 'OTHER_YEAR'],
        ['Ignoré', 'CLASS_IGNORED'],
      ]),
    );
    expect(body.leftBehind).toContainEqual({
      studentId: ignored.id,
      firstName: 'Ignoré',
      lastName: 'Ben Salem',
      className: 'CP-B',
      schoolYear: FROM_YEAR,
      reason: 'CLASS_IGNORED',
    });
  });

  it('flags a class that does not exist in the target year', async () => {
    await harness.addPupil(school, cpA);

    const { body } = await preview({ [cpA.id]: cpB.id }).expect(201);

    expect(body.plan).toContainEqual(
      expect.objectContaining({ fromClassId: cpA.id, isTargetMissing: true, toClassName: null }),
    );
  });

  // ── Commit ─────────────────────────────────────────────────────────────────

  it('moves the pupils to the target class', async () => {
    const pupil = await harness.addPupil(school, cpA);

    const { body } = await commit({ [cpA.id]: ce1.id }).expect(201);

    expect(body).toEqual({ promoted: 1, graduated: 0, logId: expect.any(String) });
    expect(await reload(pupil)).toMatchObject({ classId: ce1.id, classroom: 'CE1-A' });
  });

  it('keeps which pupil came from which class', async () => {
    const fromA = await harness.addPupil(school, cpA);
    const fromB = await harness.addPupil(school, cpB);

    const { body } = await commit({ [cpA.id]: ce1.id, [cpB.id]: ce1.id }).expect(201);

    const [trace] = await harness.traces(school, 'class.promotion');
    expect(trace).toMatchObject({
      action: 'class.promotion_committed',
      userId: direction.user.id,
      metadata: { promotionLogId: body.logId, ...YEARS },
    });
    const { moves } = trace!.metadata as { moves: unknown[] };
    expect(moves).toHaveLength(2);
    expect(moves).toContainEqual({ fromClassId: cpA.id, to: ce1.id, studentIds: [fromA.id] });
    expect(moves).toContainEqual({ fromClassId: cpB.id, to: ce1.id, studentIds: [fromB.id] });
  });

  it('takes graduates out of the school, without a class', async () => {
    const graduate = await harness.addPupil(school, cpA);

    const { body } = await commit({ [cpA.id]: GRADUATED }).expect(201);

    expect(body).toMatchObject({ promoted: 1, graduated: 1 });
    expect(await reload(graduate)).toMatchObject({
      status: StudentStatus.ALUMNI,
      classId: null,
      classroom: '',
    });
    const roster = await harness.as(direction).get('/api/students').expect(200);
    expect(roster.body.total).toBe(0);
  });

  it('sends a pupil who repeats the year elsewhere than their class', async () => {
    const newCp = await harness.addClass(school, { name: 'CP-A', schoolYear: TO_YEAR });
    const repeats = await harness.addPupil(school, cpA);
    const leaves = await harness.addPupil(school, cpA);
    const follows = await harness.addPupil(school, cpA);

    const { body } = await commit(
      { [cpA.id]: ce1.id },
      { [repeats.id]: newCp.id, [leaves.id]: GRADUATED },
    ).expect(201);

    expect(body).toMatchObject({ promoted: 3, graduated: 1 });
    expect(await reload(repeats)).toMatchObject({ classId: newCp.id, classroom: 'CP-A' });
    expect((await reload(leaves)).status).toBe(StudentStatus.ALUMNI);
    expect((await reload(follows)).classId).toBe(ce1.id);
  });

  it('writes nothing at all when one target is wrong, and names the class', async () => {
    const pupil = await harness.addPupil(school, cpA);
    await harness.addPupil(school, cpB);

    const { body } = await commit({ [cpA.id]: ce1.id, [cpB.id]: cpA.id }).expect(400);

    expect(body.code).toBe('TARGET_CLASS_NOT_FOUND');
    expect(body.message).toContain('CP-B');
    expect((await reload(pupil)).classId).toBe(cpA.id);
  });

  it('refuses a promotion that would move nobody', async () => {
    const { body } = await commit({ [cpA.id]: ce1.id }).expect(400);

    expect(body.code).toBe('NOTHING_TO_PROMOTE');
    expect(await harness.prisma.classPromotionLog.count({ where: { tenantId: school.id } })).toBe(
      0,
    );
  });

  it('promotes once when the button is pressed twice', async () => {
    await harness.addPupil(school, cpA);

    const answers = await Promise.all([
      commit({ [cpA.id]: ce1.id }),
      commit({ [cpA.id]: ce1.id }),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 400]);
    expect(await harness.traces(school, 'class.promotion')).toHaveLength(1);
  });

  it.each([
    ['the same year twice', { fromYear: FROM_YEAR, toYear: FROM_YEAR, mapping: {} }],
    ['a year that is not one', { fromYear: FROM_YEAR, toYear: '2027', mapping: {} }],
    ['a target that is not text', { ...YEARS, mapping: { a: { contains: '' } } }],
  ])('refuses %s', async (_case, body) => {
    await harness.as(direction).post('/api/classes/promote/preview').send(body).expect(400);
    await harness.as(direction).post('/api/classes/promote/commit').send(body).expect(400);
  });

  it('counts again a pupil put back in a class after leaving by mistake', async () => {
    const pupil = await harness.addPupil(school, cpA);
    await commit({ [cpA.id]: GRADUATED }).expect(201);
    await harness
      .as(direction)
      .patch(`/api/students/${pupil.id}`)
      .send({ classId: cpA.id })
      .expect(200);

    expect((await preview({ [cpA.id]: ce1.id }).expect(201)).body.total).toBe(1);
  });

  // ── Undo ───────────────────────────────────────────────────────────────────

  it('undoes a promotion, graduates included', async () => {
    const fromA = await harness.addPupil(school, cpA);
    const fromB = await harness.addPupil(school, cpB);
    const { body } = await commit({ [cpA.id]: ce1.id, [cpB.id]: GRADUATED }).expect(201);

    const undone = await undo(body.logId).expect(200);

    expect(undone.body).toEqual({ restored: 2, left: 0 });
    expect(await reload(fromA)).toMatchObject({ classId: cpA.id, classroom: 'CP-A' });
    expect(await reload(fromB)).toMatchObject({
      classId: cpB.id,
      classroom: 'CP-B',
      status: StudentStatus.ACTIVE,
    });
    expect((await undo(body.logId).expect(409)).body.code).toBe('PROMOTION_ALREADY_UNDONE');
    expect((await harness.traces(school, 'class.promotion')).at(-1)).toMatchObject({
      action: 'class.promotion_undone',
      userId: direction.user.id,
      metadata: { promotionLogId: body.logId },
    });
  });

  it('leaves alone whoever moved since, or has no class to go back to', async () => {
    const other = await harness.addClass(school, { name: 'CE1-B', schoolYear: TO_YEAR });
    const moved = await harness.addPupil(school, cpA);
    const back = await harness.addPupil(school, cpA);
    const homeless = await harness.addPupil(school, cpB);
    const { body } = await commit({ [cpA.id]: ce1.id, [cpB.id]: ce1.id }).expect(201);
    const admin = harness.as(direction);
    await admin.patch(`/api/students/${moved.id}`).send({ classId: other.id }).expect(200);
    await admin.delete(`/api/classes/${cpB.id}`).expect(204);

    expect((await undo(body.logId).expect(200)).body).toEqual({ restored: 1, left: 2 });

    expect((await reload(back)).classId).toBe(cpA.id);
    expect((await reload(moved)).classId).toBe(other.id);
    expect((await reload(homeless)).classId).toBe(ce1.id);
  });

  it('says so when the pupils of an old promotion were not written down', async () => {
    const { id } = await harness.prisma.classPromotionLog.create({
      data: {
        id: `old-${school.id}`,
        tenantId: school.id,
        ...YEARS,
        mapping: { [cpA.id]: ce1.id },
        studentCount: 12,
        executedById: direction.user.id,
      },
    });

    expect((await undo(id).expect(409)).body.code).toBe('PROMOTION_NOT_TRACED');
  });

  it('lists the last promotions, with who did them and whether they can be undone', async () => {
    await harness.addPupil(school, cpA);
    await harness.addPupil(school, cpB);
    const first = (await commit({ [cpA.id]: ce1.id }).expect(201)).body.logId;
    const second = (await commit({ [cpB.id]: GRADUATED }).expect(201)).body.logId;
    await undo(first).expect(200);

    const { body } = await history(direction).expect(200);

    expect(body.items).toEqual([
      {
        id: second,
        ...YEARS,
        studentCount: 1,
        executedAt: expect.any(String),
        executedBy: { firstName: 'Leïla', lastName: 'Trabelsi' },
        undoneAt: null,
        canBeUndone: true,
      },
      expect.objectContaining({ id: first, undoneAt: expect.any(String), canBeUndone: false }),
    ]);
  });

  // ── Who may, and where ─────────────────────────────────────────────────────

  it('is the business of the direction only', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const body = { ...YEARS, mapping: {} };

    await harness.as(teacher).post('/api/classes/promote/preview').send(body).expect(403);
    await harness.as(teacher).post('/api/classes/promote/commit').send(body).expect(403);
    await harness.as(teacher).post('/api/classes/promote/any/undo').expect(403);
    await history(teacher).expect(403);
  });

  it('refuses the classes and the pupils of another school, wherever they are named', async () => {
    const elsewhere = await harness.openSchool();
    const theirCp = await harness.addClass(elsewhere, { name: 'CP-A' });
    const theirCe1 = await harness.addClass(elsewhere, { name: 'CE1-A', schoolYear: TO_YEAR });
    const theirPupil = await harness.addPupil(elsewhere, theirCp);
    const ourPupil = await harness.addPupil(school, cpA);
    // The rest of each request is right, and the class of the second one is empty: it must not
    // go through with a part that did nothing.
    const right = { [cpA.id]: ce1.id };
    const requests: [string, Targets, Targets?][] = [
      ['CLASS_NOT_FOUND', { ...right, [theirCp.id]: ce1.id }],
      ['CLASS_NOT_FOUND', { ...right, [cpB.id]: theirCe1.id }],
      ['CLASS_NOT_FOUND', right, { [ourPupil.id]: theirCe1.id }],
      ['STUDENT_NOT_FOUND', right, { [theirPupil.id]: ce1.id }],
    ];

    for (const [code, mapping, exceptions] of requests) {
      expect((await preview(mapping, exceptions).expect(404)).body.code).toBe(code);
      expect((await commit(mapping, exceptions).expect(404)).body.code).toBe(code);
    }

    expect(await reload(ourPupil)).toEqual(ourPupil);
    expect(await reload(theirPupil)).toEqual(theirPupil);
    expect((await history(direction).expect(200)).body.items).toEqual([]);
  });

  it('cannot be undone, nor read, from another school', async () => {
    const elsewhere = await harness.openSchool();
    const stranger = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
    const pupil = await harness.addPupil(school, cpA);

    const { logId } = (await commit({ [cpA.id]: ce1.id }).expect(201)).body;
    await harness.as(stranger).post(`/api/classes/promote/${logId}/undo`).expect(404);
    expect((await history(stranger).expect(200)).body.items).toEqual([]);
    expect((await reload(pupil)).classId).toBe(ce1.id);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  type Targets = Record<string, string>;

  function preview(mapping: Targets, exceptions?: Targets) {
    return harness
      .as(direction)
      .post('/api/classes/promote/preview')
      .send({ ...YEARS, mapping, exceptions });
  }

  function commit(mapping: Targets, exceptions?: Targets) {
    return harness
      .as(direction)
      .post('/api/classes/promote/commit')
      .send({ ...YEARS, mapping, exceptions });
  }

  function undo(logId: string) {
    return harness.as(direction).post(`/api/classes/promote/${logId}/undo`);
  }

  function history(account: Account) {
    return harness.as(account).get('/api/classes/promote/history');
  }

  function reload({ id }: Pick<Student, 'id'>): Promise<Student> {
    return harness.prisma.student.findUniqueOrThrow({ where: { id } });
  }
});
