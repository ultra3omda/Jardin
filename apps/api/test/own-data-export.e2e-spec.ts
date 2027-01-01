/** The file in which somebody finds what the school keeps about them, and about nobody else. */
import { createId } from '@paralleldrive/cuid2';
import {
  AppointmentStatus,
  NotificationType,
  type Student,
  type Tenant,
  UserRole,
} from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { itIs } from './support/clock';
import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const EXPORT = '/api/users/me/export';
const TRIES_AN_HOUR = 3;

describe('The export of one’s own data (e2e)', () => {
  itIs('2026-12-15T09:00:00Z');

  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;

  beforeAll(async () => {
    harness = await SchoolHarness.start('own-data');
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    ({ school, payroll } = await Payroll.open(harness));
  });

  const download = (who: Account) => harness.as(who).post(EXPORT);

  /** One family with a child, a message, a notification, an appointment and an invoice. */
  async function family(name: string): Promise<{ parent: Account; child: Student }> {
    const parent = await harness.account(school, UserRole.PARENT, {
      firstName: `Parent${name}`,
      phone: `+216 20 000 0${name.length}`,
      pushEnabled: false,
    });
    const child = await harness.addPupil(school, null, { firstName: `Enfant${name}` });
    await harness.linkParent(parent, child);
    const { prisma } = harness;
    const [tenantId, day] = [school.id, new Date('2026-11-02T09:00:00Z')];
    await prisma.conversation.create({
      data: {
        id: createId(),
        tenantId,
        participants: {
          create: [{ userId: parent.user.id }, { userId: payroll.direction.user.id }],
        },
        messages: {
          create: [
            { id: createId(), tenantId, senderId: parent.user.id, body: `Bonjour de ${name}` },
            {
              id: createId(),
              tenantId,
              senderId: payroll.direction.user.id,
              body: `Réponse à ${name}`,
            },
          ],
        },
      },
    });
    await prisma.notification.create({
      data: {
        tenantId,
        userId: parent.user.id,
        type: NotificationType.SYSTEM,
        title: 'Information',
        body: `Pour ${name}`,
      },
    });
    const type = await prisma.appointmentType.create({
      data: { id: createId(), tenantId, name: 'Bilan' },
    });
    const slot = await prisma.appointmentSlot.create({
      data: {
        id: createId(),
        tenantId,
        staffUserId: payroll.direction.user.id,
        startsAt: day,
        endsAt: new Date(day.getTime() + 1_200_000),
        isBooked: true,
      },
    });
    await prisma.appointment.create({
      data: {
        id: createId(),
        tenantId,
        slotId: slot.id,
        typeId: type.id,
        parentUserId: parent.user.id,
        studentId: child.id,
        status: AppointmentStatus.CONFIRMED,
        note: `Question de ${name}`,
      },
    });
    await prisma.invoice.create({
      data: {
        tenantId,
        studentId: child.id,
        number: `2026-00000${name.length}`,
        title: `Scolarité ${name}`,
        amount: '450.250',
        dueDate: day,
        items: { create: [{ label: 'Trimestre 1', unitPrice: '450.250', amount: '450.250' }] },
        payments: { create: [{ amount: '200.125', method: 'cash', paidAt: day }] },
      },
    });
    return { parent, child };
  }

  it('gives a parent everything about them, and nothing of another family', async () => {
    const { parent, child } = await family('Un');
    await family('Trois');

    const { body, headers } = await download(parent).expect(200);

    expect(headers['cache-control']).toContain('no-store');
    expect(body.account).toMatchObject({
      email: parent.user.email,
      firstName: 'ParentUn',
      phone: '+216 20 000 02',
      preferences: { pushEnabled: false, emailNotificationsEnabled: true },
    });
    expect(body.school).toMatchObject({ name: school.name });
    expect(body.children).toEqual([
      expect.objectContaining({ id: child.id, firstName: 'EnfantUn', relation: 'MOTHER' }),
    ]);
    expect(body.messagesSent.map(({ body: text }: { body: string }) => text)).toEqual([
      'Bonjour de Un',
    ]);
    expect(body.notifications).toEqual([expect.objectContaining({ body: 'Pour Un' })]);
    expect(body.appointments).toEqual([
      expect.objectContaining({
        type: 'Bilan',
        status: 'CONFIRMED',
        startsAt: '2026-11-02T09:00:00.000Z',
        note: 'Question de Un',
      }),
    ]);
    expect(body.invoices).toEqual([
      expect.objectContaining({
        number: '2026-000002',
        title: 'Scolarité Un',
        amount: '450.25',
        currency: 'TND',
        items: [expect.objectContaining({ label: 'Trimestre 1', amount: '450.25' })],
        payments: [expect.objectContaining({ amount: '200.125', method: 'cash' })],
      }),
    ]);
    expect(body.sessions).toHaveLength(1);
    const everything = JSON.stringify(body);
    expect(everything).not.toMatch(/Trois|Réponse à/);
    expect(everything).not.toMatch(/passwordHash|tokenHash|expoPushToken/);
  });

  it('gives an employee their contract, their leave and what was issued to them', async () => {
    const [teacher, colleague] = await Promise.all([
      harness.account(school, UserRole.TEACHER, { firstName: 'Salma' }),
      harness.account(school, UserRole.TEACHER, { firstName: 'Collègue' }),
    ]);
    const contract = await payroll.hire(teacher, 1100);
    for (const [effectiveOn, baseSalary] of [
      ['2025-10-01', 1250.5] as const,
      ['2090-01-01', 1999] as const,
    ]) {
      await harness
        .as(payroll.direction)
        .post(`/api/hr/contracts/${contract.id}/salary-steps`)
        .send({ effectiveOn, baseSalary })
        .expect(201);
    }
    await payroll.hire(colleague, 3333);
    await harness.prisma.employmentContract.update({
      where: { id: contract.id },
      data: {
        notes: 'Remarque interne',
        trialEndDate: new Date('2025-11-30T00:00:00.000Z'),
        endedOn: new Date('2090-06-30T00:00:00.000Z'),
        endReason: 'AGREEMENT',
      },
    });
    await payroll.issued(teacher, '2026-10');
    await payroll.draft(teacher, '2026-11');
    await payroll.issued(colleague, '2026-10');
    await harness
      .as(teacher)
      .post('/api/hr/leaves')
      .send({ type: 'PAID', startDate: '2027-01-04', endDate: '2027-01-06' })
      .expect(201);

    for (const [who, idCardNumber] of [
      [teacher, '01234567'] as const,
      [colleague, '76543210'] as const,
    ]) {
      await harness
        .as(payroll.direction)
        .patch(`/api/hr/employee-files/${who.user.id}`)
        .send({ idCardNumber, birthDate: '1990-04-12' })
        .expect(200);
    }

    const { body } = await download(teacher).expect(200);

    expect(body.contracts).toEqual([
      expect.objectContaining({
        type: 'CDI',
        baseSalary: '1100',
        // Not the raise that the direction only plans.
        salaryChanges: [{ effectiveOn: '2025-10-01', baseSalary: '1250.5' }],
        status: 'ACTIVE',
        payBasis: 'MONTHLY',
        trialEndDate: '2025-11-30',
        // Nor the departure.
        endedOn: null,
        endReason: null,
      }),
    ]);
    expect(body.employeeFile).toEqual([
      expect.objectContaining({ idCardNumber: '01234567', birthDate: '1990-04-12' }),
    ]);
    expect(body.leave).toEqual([expect.objectContaining({ status: 'PENDING', days: 3 })]);
    expect(body.payslips).toEqual([
      expect.objectContaining({ period: '2026-10', netSalary: '1250.5', status: 'ISSUED' }),
    ]);
    expect(JSON.stringify(body)).not.toMatch(/Remarque interne|3333|Collègue|76543210/);
  });

  it('gives the direction their own actions, not what was done to others', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER, { firstName: 'Salma' });
    await payroll.hire(teacher, 1250.5);

    const { body } = await download(payroll.direction).expect(200);

    const actions = body.actions.map(({ action }: { action: string }) => action);
    expect(actions).toContain('contract.created');
    expect(body.contracts).toEqual([]);
    expect(JSON.stringify(body)).not.toMatch(/1250|Salma/);
  });

  it('says in plain words what it holds, and what is asked elsewhere', async () => {
    const { parent } = await family('Un');

    const { body } = await download(parent).expect(200);

    const about = body.about.join(' ');
    expect(about).toContain('messages que vous avez envoyés');
    expect(about).toContain('dossier scolaire');
    expect(about).not.toContain('intégralité');
  });

  it('leaves a trace that counts, without repeating anything', async () => {
    const { parent } = await family('Un');

    await download(parent).expect(200);

    const [trace] = await harness.traces(school, 'users.export_generated');
    expect(trace).toMatchObject({ userId: parent.user.id, resource: 'user' });
    expect(trace?.metadata).toMatchObject({
      contents: { messagesSent: 1, invoices: 1, payslips: 0 },
    });
    expect(JSON.stringify(trace?.metadata)).not.toContain('Bonjour');
  });

  it('is asked for a few times an hour at most', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);

    const answers: number[] = [];
    // The limits are off in the tests otherwise.
    vi.stubEnv('NODE_ENV', 'production');
    try {
      for (let i = 0; i <= TRIES_AN_HOUR; i += 1) answers.push((await download(teacher)).status);
    } finally {
      vi.stubEnv('NODE_ENV', 'test');
    }

    expect(answers).toEqual([...Array<number>(TRIES_AN_HOUR).fill(200), 429]);
  });
});
