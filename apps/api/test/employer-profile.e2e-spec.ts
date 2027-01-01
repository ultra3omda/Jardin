/** The school as an employer: what its payslips and its declarations will say of it. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const PATH = '/api/hr/employer';
const COMPLETE = {
  legalName: 'Société El Amal SARL',
  legalRepresentative: 'Mouna Ayadi',
  cnssNumber: '1234567890',
  cnssOperationCode: '0000',
  workAccidentRate: 50,
  weeklyHours: 40,
  sectorAgreement: 'Enseignement privé',
  owesTrainingTax: true,
  owesHousingFund: false,
  payDay: 28,
};

describe('The school as an employer (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('employer');
  }, 60_000);

  beforeEach(async () => {
    school = await harness.openSchool({ address: null });
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(() => harness.stop());

  const read = async () => (await harness.as(direction).get(PATH).expect(200)).body;
  const write = (changes: object) => harness.as(direction).patch(PATH).send(changes);

  it('says what is missing, the address of the school included', async () => {
    expect(await read()).toMatchObject({
      legalName: null,
      owesTrainingTax: null,
      missing: [
        'legalName',
        'address',
        'cnssNumber',
        'workAccidentRate',
        'weeklyHours',
        'owesTrainingTax',
        'owesHousingFund',
      ],
    });

    const { body } = await write({ ...COMPLETE, cnssNumber: '12345678 - 90' }).expect(200);
    expect(body).toEqual({ ...COMPLETE, missing: ['address'] });

    await harness.prisma.tenant.update({ where: { id: school.id }, data: { address: 'Sfax' } });
    expect(await read()).toEqual({ ...COMPLETE, missing: [] });
  });

  it('changes only what is sent, with a trace of it', async () => {
    await write(COMPLETE).expect(200);
    await write({ workAccidentRate: 0, sectorAgreement: '' }).expect(200);
    await write({ workAccidentRate: 0 }).expect(200);

    expect(await read()).toMatchObject({ ...COMPLETE, workAccidentRate: 0, sectorAgreement: null });
    const traces = await harness.traces(school, 'employer.');
    expect(traces).toHaveLength(2);
    expect(traces[1]).toMatchObject({
      action: 'employer.updated',
      userId: direction.user.id,
      metadata: {
        fields: ['workAccidentRate', 'sectorAgreement'],
        values: { workAccidentRate: { from: 50, to: 0 } },
      },
    });
  });

  it('refuses what cannot be one', async () => {
    for (const wrong of [
      { weeklyHours: 35 },
      { workAccidentRate: 0.5 },
      { workAccidentRate: 1001 },
      { cnssNumber: '12' },
      { cnssOperationCode: 'ABCD' },
      { owesTrainingTax: 'oui' },
      { payDay: 32 },
      { address: 'Sfax' },
    ]) {
      await write(wrong).expect(400);
    }
  });

  it('is for the direction of this school alone', async () => {
    await write(COMPLETE).expect(200);
    for (const role of [UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT]) {
      const other = await harness.account(school, role);
      await harness.as(other).get(PATH).expect(403);
      await harness.as(other).patch(PATH).send({ payDay: 1 }).expect(403);
    }
    const elsewhere = await harness.openSchool();
    const director = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
    const { body } = await harness.as(director).get(PATH).expect(200);
    expect(body.legalName).toBeNull();
  });
});
