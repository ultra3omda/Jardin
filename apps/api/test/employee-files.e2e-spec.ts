/** The legal file of each employee: who writes it, who reads it, and what a trace says of it. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const FILES = '/api/hr/employee-files';
/** 99 is the code of no bank; the key is a real one. */
const RIB = '99001000000000000165';
const COMPLETE = {
  idCardNumber: '01234567',
  cnssNumber: '1234567890',
  hireDate: '2024-09-01',
  jobTitle: 'Enseignante',
  category: 'Catégorie 5',
  paymentMode: 'TRANSFER',
  rib: RIB,
};
const NEVER_IN_A_TRACE = ['01234567', '1234567890', RIB, 'Rue du Lac', 'Nom de la carte', '1990'];

describe('The legal files of the employees (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let teacher: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('employee-files');
  }, 60_000);

  beforeEach(async () => {
    const opened = await Payroll.open(harness);
    school = opened.school;
    direction = opened.payroll.direction;
    teacher = await harness.account(school, UserRole.TEACHER, {
      firstName: 'Éloïse',
      lastName: 'Trabelsi',
    });
  });

  afterAll(() => harness.stop());

  const pathOf = ({ user }: Account): string => `${FILES}/${user.id}`;
  const write = (who: Account, changes: object) =>
    harness.as(direction).patch(pathOf(who)).send(changes);
  const list = async (query = '') =>
    (await harness.as(direction).get(`${FILES}${query}`).expect(200)).body;

  it('starts empty and says what is missing, until it is written', async () => {
    const before = await harness.as(direction).get(pathOf(teacher)).expect(200);
    expect(before.body).toMatchObject({
      userId: teacher.user.id,
      employeeName: 'Éloïse Trabelsi',
      idCardNumber: null,
      isHeadOfFamily: false,
      dependentChildren: 0,
      taxRegime: 'SCALE',
      missing: ['idCardNumber', 'cnssNumber', 'hireDate', 'jobTitle', 'category', 'paymentMode'],
    });

    // As it is read on the papers, and from an Arabic keyboard.
    const typed = {
      idCardNumber: ' 01 234 567',
      cnssNumber: '12345678-90',
      rib: '٩٩ 001 0000000000001 65',
    };
    await write(teacher, { ...COMPLETE, ...typed }).expect(200);

    const { body } = await harness.as(direction).get(pathOf(teacher)).expect(200);
    expect(body).toMatchObject({ ...COMPLETE, missing: [] });
  });

  it('changes only what is sent, and empties what is sent empty', async () => {
    await write(teacher, { ...COMPLETE, isHeadOfFamily: true, dependentChildren: 2 }).expect(200);

    const { body } = await write(teacher, {
      dependentChildren: 3,
      hireDate: null,
      category: '',
    }).expect(200);

    expect(body).toMatchObject({
      ...COMPLETE,
      hireDate: null,
      category: null,
      isHeadOfFamily: true,
      dependentChildren: 3,
      missing: ['hireDate', 'category'],
    });
  });

  it('names what changed in the trace, and copies nothing of the person', async () => {
    await write(teacher, {
      ...COMPLETE,
      birthDate: '1990-04-12',
      insuredName: 'Nom de la carte',
      address: 'Rue du Lac',
    }).expect(200);
    await write(teacher, { jobTitle: 'Directrice adjointe', dependentChildren: 1 }).expect(200);
    await write(teacher, { jobTitle: 'Directrice adjointe' }).expect(200);

    const traces = await harness.traces(school, 'employee_file.');
    expect(traces).toHaveLength(2);
    expect(traces[1]).toMatchObject({
      action: 'employee_file.updated',
      userId: direction.user.id,
      metadata: {
        employeeId: teacher.user.id,
        fields: ['jobTitle', 'dependentChildren'],
        values: { jobTitle: { from: 'Enseignante', to: 'Directrice adjointe' } },
      },
    });
    const written = JSON.stringify(traces);
    for (const secret of NEVER_IN_A_TRACE) expect(written).not.toContain(secret);
  });

  it('keeps one file of somebody that two people write at once', async () => {
    const answers = await Promise.all([
      write(teacher, { jobTitle: 'Enseignante' }),
      write(teacher, { category: 'Catégorie 5' }),
    ]);

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    const { body } = await harness.as(direction).get(pathOf(teacher)).expect(200);
    expect(body).toMatchObject({ jobTitle: 'Enseignante', category: 'Catégorie 5' });
  });

  it('refuses what cannot be one', async () => {
    for (const wrong of [
      { rib: '99001000000000000166' },
      { idCardNumber: '12' },
      { cnssNumber: '123456789' },
      { dependentChildren: -1 },
      { dependentChildren: null },
      { isHeadOfFamily: 'non' },
      { birthDate: '2024-02-30' },
      { taxRegime: 'NONE' },
      { userId: 'somebody-else' },
    ]) {
      await write(teacher, wrong).expect(400);
    }
    const { body } = await write(teacher, { birthDate: '2999-01-01' }).expect(400);
    expect(body).toMatchObject({ code: 'BIRTH_DATE_TO_COME' });
    expect(await harness.prisma.employeeFile.count({ where: { tenantId: school.id } })).toBe(0);
  });

  describe('the list', () => {
    it('has everybody on the payroll, those who left at the end, and no number', async () => {
      const cook = await harness.account(school, UserRole.STAFF, { lastName: 'Ayadi' });
      const gone = await harness.account(school, UserRole.STAFF, { lastName: 'Aabid' });
      await harness.prisma.user.update({
        where: { id: gone.user.id },
        data: { deletedAt: new Date('2026-06-30T10:00:00Z') },
      });
      await harness.account(school, UserRole.PARENT);
      await write(teacher, COMPLETE).expect(200);
      await write(gone, { jobTitle: 'Gardien' }).expect(200);

      const { items, total } = await list();

      expect(total).toBe(3);
      expect(items.map(({ userId }: { userId: string }) => userId)).toEqual([
        cook.user.id,
        teacher.user.id,
        gone.user.id,
      ]);
      expect(items[1]).toEqual({
        userId: teacher.user.id,
        employeeName: 'Éloïse Trabelsi',
        employeeActive: true,
        employeeHasAccess: true,
        role: 'TEACHER',
        jobTitle: 'Enseignante',
        missing: [],
      });
      expect(items[2]).toMatchObject({ employeeActive: false, jobTitle: 'Gardien' });
    });

    it('is given by page, and searched without accents', async () => {
      await harness.account(school, UserRole.STAFF, { lastName: 'Ayadi' });

      expect(await list('?page=2&pageSize=1')).toMatchObject({
        total: 2,
        items: [{ userId: teacher.user.id }],
      });
      expect(await list('?search=eloise')).toMatchObject({
        total: 1,
        items: [{ userId: teacher.user.id }],
      });
    });
  });

  it('lets an employee read their own file, and nobody else’s', async () => {
    const colleague = await harness.account(school, UserRole.STAFF);
    const parent = await harness.account(school, UserRole.PARENT);
    await write(teacher, COMPLETE).expect(200);

    const own = await harness.as(teacher).get(pathOf(teacher)).expect(200);
    expect(own.body).toMatchObject(COMPLETE);
    await harness.as(colleague).get(pathOf(teacher)).expect(404);
    await harness.as(teacher).patch(pathOf(teacher)).send({ rib: null }).expect(403);
    await harness.as(teacher).get(FILES).expect(403);
    await harness.as(parent).get(pathOf(teacher)).expect(403);
  });

  it('is only of those the school pays, and never of another school', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const { payroll: elsewhere } = await Payroll.open(harness);
    await write(teacher, COMPLETE).expect(200);

    await write(parent, { jobTitle: 'x' }).expect(404);
    await harness.as(elsewhere.direction).get(pathOf(teacher)).expect(404);
    await harness.as(elsewhere.direction).patch(pathOf(teacher)).send({ rib: null }).expect(404);
    const { body } = await harness.as(elsewhere.direction).get(FILES).expect(200);
    expect(body.total).toBe(0);
    expect(
      await harness.prisma.employeeFile.findUniqueOrThrow({ where: { userId: teacher.user.id } }),
    ).toMatchObject({ rib: RIB });
  });
});
