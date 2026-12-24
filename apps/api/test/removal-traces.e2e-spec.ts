/**
 * An announcement, an event or a free slot that is no longer there: the school
 * can find out who removed it, and what it was.
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { AppointmentDesk, at } from './support/appointment-desk';
import { type Account, SchoolHarness } from './support/school-harness';

// As on the server: a request has no transaction of its own to undo its changes.
vi.hoisted(() => vi.stubEnv('RLS_SESSION_ENABLED', 'false'));

/** Something that can be removed: how it is put there, and how it is found again. */
interface Removable {
  action: string;
  path: string;
  /** What is kept of it, besides its id. */
  facts: () => Record<string, unknown>;
  add: () => Promise<string>;
  isThere: (id: string) => Promise<boolean>;
}

describe('What is removed at a school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let teacher: Account;
  let desk: AppointmentDesk;

  beforeAll(async () => {
    harness = await SchoolHarness.start('removal-traces');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER);
    desk = await AppointmentDesk.open(harness, director);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    vi.unstubAllEnvs();
    await harness.stop();
  });

  const added = async (by: Account, path: string, body: object): Promise<string> =>
    (await harness.as(by).post(path).send(body).expect(201)).body.id;

  const isListed = async (path: string, id: string): Promise<boolean> => {
    const { body } = await harness.as(director).get(path).expect(200);
    const items: { id: string }[] = body.items ?? body;
    return items.some((item) => item.id === id);
  };

  const announcement: Removable = {
    action: 'announcement.deleted',
    path: '/api/announcements',
    facts: () => ({ title: 'Sortie au musée', authorId: teacher.user.id }),
    add: () =>
      added(teacher, '/api/announcements', { title: 'Sortie au musée', body: 'Départ à 8 h.' }),
    isThere: (id) => isListed('/api/announcements', id),
  };

  const event: Removable = {
    action: 'calendar_event.deleted',
    path: '/api/calendar',
    facts: () => ({ title: "Fête de l'école", startDate: '2027-06-25', endDate: '2027-06-26' }),
    add: () =>
      added(director, '/api/calendar', {
        title: "Fête de l'école",
        type: 'EVENT',
        startDate: '2027-06-25',
        endDate: '2027-06-26',
      }),
    isThere: (id) => isListed('/api/calendar?schoolYear=2026-2027', id),
  };

  const slot: Removable = {
    action: 'appointment_slot.deleted',
    path: '/api/appointments/slots',
    facts: () => ({
      staffUserId: teacher.user.id,
      startsAt: new Date(at('09:00')).toISOString(),
    }),
    add: () => desk.slotOf(teacher),
    isThere: (id) => isListed('/api/appointments/slots', id),
  };

  describe.each([
    ['an announcement', announcement],
    ['an event of the calendar', event],
    ['a free slot', slot],
  ])('when it is %s', (_what, { action, path, facts, add, isThere }) => {
    it('leaves who did it, and what it was', async () => {
      const id = await add();

      const { status } = await harness.as(director).delete(`${path}/${id}`);

      expect(status).toBeLessThan(300);
      expect(await isThere(id)).toBe(false);
      const [trace, ...others] = await harness.traces(school, action);
      expect(others).toEqual([]);
      expect(trace).toMatchObject({ userId: director.user.id, metadata: facts() });
      expect(Object.values(trace!.metadata as object)).toContain(id);
      expect(trace!.ip).toBeTruthy();
    });

    it('stays where it is when its trace cannot be kept', async () => {
      const id = await add();
      const journal = harness.accounts.moduleRef.get(AuditTrailService);
      vi.spyOn(journal, 'record').mockRejectedValue(new Error('the journal is down'));

      await harness.as(director).delete(`${path}/${id}`).expect(500);

      expect(await isThere(id)).toBe(true);
    });
  });

  it('leaves nothing when it was refused', async () => {
    const id = await announcement.add();
    const colleague = await harness.account(school, UserRole.TEACHER);

    await harness.as(colleague).delete(`${announcement.path}/${id}`).expect(403);

    expect(await harness.traces(school, announcement.action)).toEqual([]);
  });
});
