import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Href } from 'expo-router';

import type { UserRole } from '@/lib/auth/types';
import { resolveNotificationRoute } from '@/lib/notifications/routes';

const CONVERSATION = { pathname: '/(app)/messages/[id]', params: { id: 'c1' } };
const ANNOUNCEMENTS = '/(app)/messages/announcements';
const INBOX = null;

/** Every type the API sends, with the data it really attaches to it. */
const NOTIFICATIONS: [
  type: string,
  data: Record<string, unknown>,
  parent: Href | null,
  staff: Href | null,
][] = [
  ['MESSAGE', { conversationId: 'c1' }, CONVERSATION, CONVERSATION],
  ['ANNOUNCEMENT', { announcementTitle: 'Sortie' }, ANNOUNCEMENTS, ANNOUNCEMENTS],
  ['GRADE', { studentName: 'Lina', subjectName: 'Maths' }, '/(app)/pedagogy', INBOX],
  ['INVOICE', { studentName: 'Lina', amount: 300 }, '/(app)/parent/payments', INBOX],
  ['PAYMENT_REMINDER', { installmentId: 'i1' }, '/(app)/parent/payments', INBOX],
  ['OBSERVATION', { studentId: 's1' }, '/(app)/parent/observations', INBOX],
  ['ACTIVITY_REPORT', { activityId: 'a1' }, '/(app)/parent/activities', INBOX],
  ['APPOINTMENT', { appointmentId: 'r1' }, '/(app)/parent/appointments', INBOX],
  ['ATTENDANCE', { studentName: 'Lina', justified: false }, INBOX, INBOX],
  ['SYSTEM', { studentName: 'Lina', severity: 'HIGH' }, INBOX, INBOX],
  ['A_TYPE_ADDED_LATER', {}, INBOX, INBOX],
];

const OTHER_ROLES: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'];

function screenFile(route: Href): string {
  const pathname = typeof route === 'string' ? route : route.pathname;
  return join(__dirname, '../../../app', pathname);
}

describe.each(NOTIFICATIONS)('a notification of type %s', (type, data, parentRoute, staffRoute) => {
  it('leads a parent to the right screen', () => {
    expect(resolveNotificationRoute(type, data, 'PARENT')).toEqual(parentRoute);
  });

  it.each(OTHER_ROLES)('never leads a %s to a screen made for parents', (role) => {
    expect(resolveNotificationRoute(type, data, role)).toEqual(staffRoute);
  });

  it('leads to a screen that exists', () => {
    if (!parentRoute) return;
    const file = screenFile(parentRoute);
    expect(existsSync(`${file}.tsx`) || existsSync(join(file, 'index.tsx'))).toBe(true);
  });
});

it('stays in the list when a message does not say which conversation it belongs to', () => {
  expect(resolveNotificationRoute('MESSAGE', undefined, 'PARENT')).toBeNull();
  expect(resolveNotificationRoute('MESSAGE', { conversationId: 12 }, 'PARENT')).toBeNull();
});
