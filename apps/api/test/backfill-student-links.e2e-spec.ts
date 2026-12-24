/**
 * The repair to run once on schools that existed before pupils were tied to their
 * class and to their parents by a link.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { type Class, PrismaClient, StudentStatus, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  type LinksRepair,
  type RepairOptions,
  repairSchoolLinks,
} from '../src/students/backfill/repair-school-links';
import { type Account, SchoolHarness } from './support/school-harness';

const LAST_YEAR = schoolYearFrom(currentSchoolYear(), -1);
const NEXT_YEAR = schoolYearFrom(currentSchoolYear(), 1);
const NOTHING: LinksRepair = {
  classesAttached: 0,
  classNamesCopied: 0,
  pupilsToPlace: 0,
  parentsLinked: 0,
  parentsToReview: 0,
  parentsWithoutAccount: 0,
};

describe('Backfill of class and parent links (e2e)', () => {
  let harness: SchoolHarness;
  /** Without the tenant guard, as the script runs: every query has to name its school. */
  let database: PrismaClient;
  let school: Tenant;
  let cpA: Class;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('backfill');
    database = new PrismaClient();
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    cpA = await harness.addClass(school, { name: 'CP-A' });
    parent = await harness.account(school, UserRole.PARENT);
  });

  afterAll(async () => {
    await database.$disconnect();
    await harness.stop();
  });

  it('counts without writing unless told to', async () => {
    const lost = await harness.addPupil(school, null, {
      classroom: 'CP-A',
      parentEmail: parent.user.email,
    });

    const found = await repair({ apply: false });

    expect(found).toEqual({ ...NOTHING, classesAttached: 1, parentsLinked: 1 });
    expect(await reload(lost.id)).toEqual(lost);
    expect(await links()).toEqual([]);
    expect(await tracesOfTheScript()).toEqual([]);
  });

  it('puts pupils in the class of that name this year, and shows them to their parents', async () => {
    await harness.addClass(school, { name: 'CP-A', schoolYear: LAST_YEAR });
    await harness.addClass(school, { name: 'CP-A', schoolYear: NEXT_YEAR });
    const lost = await harness.addPupil(school, null, {
      classroom: 'cp a',
      parentEmail: parent.user.email.toUpperCase(),
    });

    expect(await repair({ apply: true })).toEqual({
      ...NOTHING,
      classesAttached: 1,
      parentsLinked: 1,
    });

    expect(await reload(lost.id)).toMatchObject({ classId: cpA.id, classroom: 'CP-A' });
    expect(await links()).toMatchObject([
      { studentId: lost.id, parentUserId: parent.user.id, isPrimaryContact: true },
    ]);
    const children = await harness.as(parent).get('/api/students/my-children').expect(200);
    expect(children.body).toHaveLength(1);
  });

  it('has nothing left to do the second time', async () => {
    await harness.addPupil(school, null, { classroom: 'CP-A', parentEmail: parent.user.email });
    await repair({ apply: true });
    const before = await links();

    expect(await repair({ apply: true })).toEqual(NOTHING);

    expect(await links()).toEqual(before);
  });

  it('counts what only the school can settle, and leaves it alone', async () => {
    const mother = await harness.account(school, UserRole.PARENT);
    // Either never linked, or taken away on purpose before that left a trace.
    const shared = await harness.addPupil(school, cpA, { parentEmail: parent.user.email });
    await harness.linkParent(mother, shared);
    await harness.addPupil(school, null, { classroom: 'CP-Z' });
    await harness.addPupil(school, cpA, { parentEmail: harness.accounts.email('unknown') });

    expect(await repair({ apply: true })).toEqual({
      ...NOTHING,
      pupilsToPlace: 1,
      parentsToReview: 1,
      parentsWithoutAccount: 1,
    });

    expect(await links()).toHaveLength(1);
  });

  it('links the parent of a child who has another one only when asked to', async () => {
    const mother = await harness.account(school, UserRole.PARENT);
    const child = await harness.addPupil(school, cpA, { parentEmail: parent.user.email });
    await harness.linkParent(mother, child, { isPrimaryContact: true });

    expect(await repair({ apply: true, linkSecondParents: true })).toEqual({
      ...NOTHING,
      parentsLinked: 1,
    });

    const [added] = (await links()).filter(({ parentUserId }) => parentUserId === parent.user.id);
    expect(added).toMatchObject({ studentId: child.id, isPrimaryContact: false });
  });

  it('does not trust the class of a file that nobody touched this year', async () => {
    const lastSpring = new Date(`${currentSchoolYear().slice(0, 4)}-05-15T08:00:00Z`);
    const forgotten = await harness.addPupil(school, null, {
      classroom: 'CP-A',
      updatedAt: lastSpring,
    });

    expect(await repair({ apply: true })).toEqual({ ...NOTHING, pupilsToPlace: 1 });
    expect((await reload(forgotten.id)).classId).toBeNull();
  });

  it('does not give back an access that was taken away', async () => {
    const direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    const child = await harness.addPupil(school, cpA, { parentEmail: parent.user.email });
    const link = await harness.linkParent(parent, child);
    await harness.as(direction).delete(`/api/parent-relations/${link.id}`).expect(204);
    // Typed again on the file, as contact details only.
    await harness.prisma.student.update({
      where: { id: child.id },
      data: { parentEmail: parent.user.email },
    });

    expect(await repair({ apply: true, linkSecondParents: true })).toEqual({
      ...NOTHING,
      parentsToReview: 1,
    });
    expect(await links()).toEqual([]);
  });

  it('leaves out the archive, closed accounts and people who are not parents', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const closed = await harness.account(school, UserRole.PARENT);
    await harness.prisma.user.update({
      where: { id: closed.user.id },
      data: { deletedAt: new Date() },
    });
    const archived = { deletedAt: new Date(), parentEmail: parent.user.email };
    await harness.addPupil(school, null, { classroom: 'CP-A', ...archived });
    await harness.addPupil(school, cpA, { parentEmail: teacher.user.email });
    await harness.addPupil(school, cpA, { parentEmail: closed.user.email });

    expect(await repair({ apply: true })).toEqual({ ...NOTHING, parentsWithoutAccount: 2 });
    expect(await links()).toEqual([]);
  });

  it('gives a graduate back to their parents, not to a class', async () => {
    const graduate = await harness.addPupil(school, null, {
      classroom: 'CP-A',
      status: StudentStatus.ALUMNI,
      parentEmail: parent.user.email,
    });

    expect(await repair({ apply: true })).toEqual({ ...NOTHING, parentsLinked: 1 });
    expect((await reload(graduate.id)).classId).toBeNull();
  });

  it('copies the name of the class again where it is out of date', async () => {
    const pupil = await harness.addPupil(school, cpA, { classroom: 'Ancien nom' });

    expect(await repair({ apply: true })).toEqual({ ...NOTHING, classNamesCopied: 1 });
    expect((await reload(pupil.id)).classroom).toBe('CP-A');
  });

  it('gets pupils out of a class of this year that was deleted with them inside', async () => {
    const retired = { name: 'CP-A (supprimée)', deletedAt: new Date() };
    const thisYear = await harness.addClass(school, retired);
    const former = await harness.addClass(school, { ...retired, schoolYear: LAST_YEAR });
    const ghost = await harness.addPupil(school, thisYear, { classroom: 'CP-A' });
    const older = await harness.addPupil(school, former, { classroom: 'CP-A' });

    expect(await repair({ apply: true })).toEqual({
      ...NOTHING,
      classesAttached: 1,
      pupilsToPlace: 1,
    });
    expect((await reload(ghost.id)).classId).toBe(cpA.id);
    expect((await reload(older.id)).classId).toBe(former.id);
  });

  it('never looks into another school', async () => {
    const elsewhere = await harness.openSchool();
    const stranger = await harness.account(elsewhere, UserRole.PARENT);
    await harness.addClass(elsewhere, { name: 'CE1-A' });
    const foreign = await harness.addPupil(elsewhere, null, {
      classroom: 'CP-A',
      parentEmail: parent.user.email,
    });
    await harness.addPupil(school, null, {
      classroom: 'CE1-A',
      parentEmail: stranger.user.email,
    });

    expect(await repair({ apply: true })).toEqual({
      ...NOTHING,
      pupilsToPlace: 1,
      parentsWithoutAccount: 1,
    });
    expect(await reload(foreign.id)).toEqual(foreign);
  });

  it('leaves a trace with ids only', async () => {
    const lost = await harness.addPupil(school, null, {
      classroom: 'CP-A',
      parentEmail: parent.user.email,
    });

    await repair({ apply: true });

    const traces = await tracesOfTheScript();
    expect(traces).toMatchObject([
      {
        action: 'student.class_attached',
        metadata: { origin: 'backfill', moves: [{ classId: cpA.id, studentIds: [lost.id] }] },
      },
      {
        action: 'parent_link.created',
        metadata: {
          origin: 'backfill',
          links: [{ parentUserId: parent.user.id, studentId: lost.id }],
        },
      },
    ]);
    expect(JSON.stringify(traces)).not.toMatch(/Adam|Ben Salem|@|CP-A/);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  function repair(options: RepairOptions): Promise<LinksRepair> {
    return repairSchoolLinks(database, school.id, options);
  }

  /** Nobody is signed in when it runs; signing in leaves traces of its own. */
  async function tracesOfTheScript() {
    return (await harness.traces(school, '')).filter(({ userId }) => userId === null);
  }

  function links() {
    return harness.prisma.parentStudent.findMany({ where: { tenantId: school.id } });
  }

  function reload(id: string) {
    return harness.prisma.student.findUniqueOrThrow({ where: { id } });
  }
});
