import { NotificationType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { destinationOf, type NotificationReader } from './notification-destinations';

const READERS: NotificationReader[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'];

describe('where a notification leads', () => {
  it.each(READERS)('opens the very conversation a message belongs to (%s)', (reader) => {
    expect(destinationOf('MESSAGE', { conversationId: 'c1' }, reader)).toEqual({
      web: '/messages/c1',
      mobile: '/(app)/messages/c1',
    });
  });

  it.each([
    ['GRADE', { studentName: 'Lina' }, '/notes', '/pedagogy'],
    ['ATTENDANCE', { studentName: 'Lina', justified: false }, '/absences', '/parent/attendance'],
    ['INVOICE', { studentName: 'Lina', amount: 300 }, '/payments', '/parent/payments'],
    ['PAYMENT_REMINDER', { installmentId: 'i1' }, '/payments', '/parent/payments'],
    ['OBSERVATION', { studentId: 's1' }, '/observations', '/parent/observations'],
    ['ACTIVITY_REPORT', { activityId: 'a1' }, '/activities', '/parent/activities'],
    ['APPOINTMENT', { appointmentId: 'r1' }, '/appointments', '/parent/appointments'],
    ['ANNOUNCEMENT', { announcementTitle: 'Sortie' }, '/announcements', '/messages/announcements'],
    // The type says nothing here: what the row holds tells the subjects apart.
    ['SYSTEM', { studentName: 'Lina', severity: 'MINOR' }, '/discipline', '/parent/discipline'],
    ['SYSTEM', { studentName: 'Lina', outcome: 'EMERGENCY' }, '/health', '/parent/health'],
    ['SYSTEM', { kind: 'journal', studentId: 's1', date: '2026-12-23' }, '/journal', '/life'],
  ])('leads a parent from %s %j to %s, whatever the age of the row', (type, data, web, screen) => {
    expect(destinationOf(type, data, 'PARENT')).toEqual({ web, mobile: `/(app)${screen}` });
  });

  it('opens the invoice itself when the notification says which one', () => {
    expect(destinationOf('INVOICE', { invoiceId: 'f1' }, 'PARENT')?.web).toBe('/payments/f1');
  });

  it('leads the team to the appointments they manage, and a parent to their own', () => {
    expect(destinationOf('APPOINTMENT', {}, 'TEACHER')?.mobile).toBe('/(app)/manage/appointments');
    expect(destinationOf('APPOINTMENT', {}, 'PARENT')?.mobile).toBe('/(app)/parent/appointments');
  });

  it.each(['SCHOOL_ADMIN', 'TEACHER', 'STAFF'] as const)(
    'never leads a %s to a page made for parents',
    (reader) => {
      expect(destinationOf('INVOICE', { invoiceId: 'f1' }, reader)).toBeNull();
      expect(destinationOf('GRADE', {}, reader)).toBeNull();
    },
  );

  it("leads to the leave of the whole staff, or to one's own", () => {
    const leave = { leaveId: 'l1' };

    expect(destinationOf('SYSTEM', leave, 'SCHOOL_ADMIN')).toEqual({
      web: '/hr?tab=leaves',
      mobile: '/(app)/manage/hr?tab=leaves',
    });
    for (const employee of ['TEACHER', 'STAFF'] as const) {
      expect(destinationOf('SYSTEM', leave, employee)).toEqual({
        web: '/mon-dossier?tab=leaves',
        mobile: '/(app)/manage/my-file?tab=leaves',
      });
    }
    expect(destinationOf('SYSTEM', leave, 'PARENT')).toBeNull();
  });

  it('leads nowhere when the row does not say what it is about', () => {
    expect(destinationOf('SYSTEM', null, 'PARENT')).toBeNull();
    expect(destinationOf('SYSTEM', {}, 'PARENT')).toBeNull();
    expect(destinationOf('A_TYPE_ADDED_LATER', {}, 'PARENT')).toBeNull();
  });

  it('stays inside the app, whatever the row holds', () => {
    expect(destinationOf('MESSAGE', { conversationId: '../../admin?x=1' }, 'PARENT')?.web).toBe(
      '/messages/..%2F..%2Fadmin%3Fx%3D1',
    );
    expect(destinationOf('MESSAGE', { conversationId: 12 }, 'PARENT')?.web).toBe('/messages');
  });

  it('knows a page for every type of notification', () => {
    const dataOf: Partial<Record<NotificationType, object>> = { SYSTEM: { severity: 'MINOR' } };

    for (const type of Object.values(NotificationType)) {
      expect(destinationOf(type, { ...dataOf[type] }, 'PARENT'), type).not.toBeNull();
    }
  });
});
