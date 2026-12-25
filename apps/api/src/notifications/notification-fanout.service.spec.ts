import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResendService } from '../common/email/resend.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { ExpoPushService } from '../common/push/expo-push.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { MailPacer } from './delivery/mail-pacer';
import { NoticeDeliveryService } from './delivery/notice-delivery.service';
import { NotificationFanoutService } from './notification-fanout.service';

/** What happens on each channel in the real application is in `test/notices.e2e-spec.ts`. */
const PARENT = {
  id: 'u1',
  role: 'PARENT',
  locale: 'fr',
  firstName: 'Salma',
  email: 'salma@klasso.test',
  emailNotificationsEnabled: true,
  expoPushToken: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
  pushEnabled: true,
  tenant: { id: 't1', name: 'École Les Jasmins', timezone: 'Africa/Tunis', brand: null },
};

function makeService() {
  const prisma = {
    user: { findMany: vi.fn().mockResolvedValue([PARENT]) },
    notification: { create: vi.fn().mockResolvedValue({}) },
  };
  const resend = { send: vi.fn().mockResolvedValue({ success: true }) };
  const push = { send: vi.fn().mockResolvedValue({ success: true }) };
  const pacer = new MailPacer();
  const db = prisma as unknown as PrismaService;
  const delivery = new NoticeDeliveryService(
    db,
    new TenantContextService(),
    resend as unknown as ResendService,
    push as unknown as ExpoPushService,
    pacer,
    new ConfigService(),
  );
  return { service: new NotificationFanoutService(delivery), prisma, resend, push, pacer };
}

describe('NotificationFanoutService', () => {
  let given: ReturnType<typeof makeService>;

  beforeEach(() => {
    given = makeService();
  });

  afterEach(() => given.pacer.onModuleDestroy());

  const listed = () => given.prisma.notification.create.mock.calls.map(([{ data }]) => data);
  const everyChannel = () =>
    vi.waitFor(() => {
      expect(given.push.send).toHaveBeenCalledTimes(1);
      expect(given.resend.send).toHaveBeenCalledTimes(1);
    });

  it.each([
    [
      'a message',
      (to: NotificationFanoutService) => to.fanoutMessage('t1', 'u1', 'Alice', 'c1'),
      { type: 'MESSAGE', title: "Nouveau message d'Alice", data: { conversationId: 'c1' } },
    ],
    [
      'a grade',
      (to: NotificationFanoutService) => to.fanoutGrade('t1', 'u1', 'Lina', 'Calcul', 'T1'),
      {
        type: 'GRADE',
        title: 'Nouvelle note : Calcul',
        body: 'Une nouvelle note en Calcul a été publiée pour Lina (T1).',
      },
    ],
    [
      'a grade that was corrected',
      (to: NotificationFanoutService) => to.fanoutGrade('t1', 'u1', 'Lina', 'Calcul', 'T1', true),
      {
        type: 'GRADE',
        title: 'Note modifiée : Calcul',
        body: 'La note de Lina en Calcul a été modifiée (T1).',
      },
    ],
    [
      'an absence given as a day',
      (to: NotificationFanoutService) => to.fanoutAbsence('t1', 'u1', 'Lina', '2025-10-15', true),
      {
        type: 'ATTENDANCE',
        body: 'Une absence justifiée a été enregistrée pour Lina le 15 octobre 2025.',
      },
    ],
    [
      'an invoice',
      (to: NotificationFanoutService) =>
        to.fanoutInvoice('t1', 'u1', {
          student: 'Lina',
          amount: 40,
          currency: 'EUR',
          invoiceId: 'f1',
        }),
      { type: 'INVOICE', body: expect.stringMatching(/40,00\s€/), data: { invoiceId: 'f1' } },
    ],
    [
      'several invoices made at once',
      (to: NotificationFanoutService) =>
        to.fanoutInvoices('t1', 'u1', {
          student: 'Lina',
          count: 2,
          total: 160,
          currency: 'TND',
          firstDay: new Date('2026-12-05'),
          lastDay: new Date('2027-01-05'),
        }),
      {
        type: 'INVOICE',
        body: expect.stringMatching(/^2 factures .* 160,000\sTND/),
        data: { studentName: 'Lina', count: 2, amount: 160 },
      },
    ],
    [
      'an observation',
      (to: NotificationFanoutService) => to.fanoutObservation('t1', 'u1', 'Des progrès', 's1'),
      { type: 'OBSERVATION', body: 'Des progrès', data: { studentId: 's1' } },
    ],
    [
      'the report of an activity',
      (to: NotificationFanoutService) =>
        to.fanoutActivityReport('t1', 'u1', 'Potager', 'Première récolte', 'a1'),
      { type: 'ACTIVITY_REPORT', title: 'Rapport : Potager', data: { activityId: 'a1' } },
    ],
    [
      'an incident',
      (to: NotificationFanoutService) =>
        to.fanoutDisciplineIncident('t1', 'u1', 'Lina', 'SUSPENSION'),
      {
        type: 'SYSTEM',
        title: 'Incident de discipline — Lina',
        body: expect.stringContaining('suspension'),
        data: { studentName: 'Lina', severity: 'SUSPENSION' },
      },
    ],
    [
      'what is past due',
      (to: NotificationFanoutService) =>
        to.fanoutPaymentReminder('t1', 'u1', {
          student: 'Lina',
          studentId: 's1',
          total: 300,
          currency: 'TND',
          dues: [
            {
              fee: 'Scolarité',
              instalment: 'Tranche 2',
              amount: 300,
              dueDay: new Date('2026-12-05'),
            },
          ],
        }),
      {
        type: 'PAYMENT_REMINDER',
        title: 'Rappel de paiement',
        body: expect.stringContaining('Scolarité (Tranche 2), échéance du 5 décembre 2026'),
        data: { studentId: 's1' },
      },
    ],
    [
      'a visit to the infirmary',
      (to: NotificationFanoutService) => to.fanoutInfirmaryVisit('t1', 'u1', 'Lina', 'SENT_HOME'),
      {
        type: 'SYSTEM',
        title: "Passage à l'infirmerie — Lina",
        data: { studentName: 'Lina', outcome: 'SENT_HOME' },
      },
    ],
  ])('lists %s for its reader', async (_what, fanOut, expected) => {
    await fanOut(given.service);

    expect(listed()).toEqual([expect.objectContaining({ tenantId: 't1', userId: 'u1' })]);
    expect(listed()[0]).toMatchObject(expected);
    await everyChannel();
  });

  it('still reaches the phone and the mailbox when the list cannot be written', async () => {
    given.prisma.notification.create.mockRejectedValue(new Error('db down'));

    await given.service.fanoutInfirmaryVisit('t1', 'u1', 'Lina', 'EMERGENCY');

    await everyChannel();
  });

  it('never fails what it announces', async () => {
    given.prisma.user.findMany.mockRejectedValue(new Error('connection lost'));

    await expect(given.service.fanoutMessage('t1', 'u1', 'Alice', 'c1')).resolves.toBeUndefined();
    expect(listed()).toEqual([]);
  });
});
