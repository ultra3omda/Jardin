import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { AuthTenant, AuthUser, TenantType } from '@/lib/auth/types';
import { getNavForUser } from '@/lib/nav/menu';

// The table that the API uses for the mails and for what the bell opens.
import {
  NOTIFICATION_DESTINATIONS,
  type NotificationSubject,
} from '../../../../api/src/notifications/notification-destinations';

const EVERY_SCHOOL: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];

/** Subjects that only some schools write to the parents about. */
const SCHOOLS: Partial<Record<NotificationSubject, TenantType[]>> = {
  grade: ['PRIMARY_SCHOOL', 'MIXED'],
  discipline: ['PRIMARY_SCHOOL', 'MIXED'],
  journal: ['KINDERGARTEN', 'MIXED'],
};

/** What follows the page in the address: the tab to open. */
const TAB = /\?.*$/;

const DESTINATIONS = Object.entries(NOTIFICATION_DESTINATIONS).flatMap(([subject, places]) =>
  places.flatMap(({ readers, web }) => readers.map((reader) => ({ subject, reader, web }))),
);

const pagesOf = (role: AuthUser['role'], type: TenantType): string[] =>
  getNavForUser({ id: 'u1', tenantId: 't1', role } as AuthUser, { id: 't1', type } as AuthTenant)
    .flatMap(({ items }) => items)
    .map(({ href }) => href);

describe('the page that a notification opens', () => {
  it.each(DESTINATIONS)('exists: $web ($subject, $reader)', ({ web }) => {
    const folder = resolve(__dirname, '../../../app/[locale]/(app)');
    const page = web.replace(TAB, '').replace(/:\w+/, '[id]');

    expect(existsSync(`${folder}${page}/page.tsx`)).toBe(true);
  });

  it.each(DESTINATIONS)('is open to its reader: $web ($subject, $reader)', (destination) => {
    const { subject, reader, web } = destination;
    const page = web.replace(TAB, '').replace(/\/:\w+/, '');

    for (const school of SCHOOLS[subject as NotificationSubject] ?? EVERY_SCHOOL) {
      expect(pagesOf(reader, school), school).toContain(page);
    }
  });
});
