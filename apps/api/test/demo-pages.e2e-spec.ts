/**
 * A prospect opens the demo on any day of the year, with one of its eight buttons: no
 * page of the menu may be empty, or stuck in another month.
 */
import { PrismaClient, TenantType, type UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { clockAt, instantAt } from '../prisma/demo/demo-clock';
import { resetDemoSchools } from '../prisma/demo/reset-demo-schools';
import { ensureSubscriptionPlans } from '../prisma/demo/subscription-plans';
import { DEMO_SCHOOL_SLUGS } from '../src/demo-login/demo-login.tenants';
import { DEMO_PERSONAS } from '../src/demo-login/dto/demo-login.dto';
import { AccountsHarness } from './support/accounts-harness';
import { deleteSchools } from './support/delete-schools';
import type { DemoPage, Row, Visit } from './support/demo-page';
import { demoPages } from './support/demo-pages';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

/** What the account with the shortest menu opens, so that no table is empty by mistake. */
const PAGES_AT_LEAST = 15;

const WRITTEN_AT = '03:30';
const OPENED_AT = '10:00';

/** From one school year to the next, the days that used to leave a school empty. */
const DAYS = [
  ['the first day of September', '2026-09-01'],
  ['a day of December', '2026-12-23'],
  ['a Sunday', '2026-12-27'],
  ['the last day of the year', '2026-12-31'],
  ['a public holiday', '2027-01-01'],
  ['a day of the summer holidays', '2027-07-14'],
  ['the last day before school starts again', '2027-08-31'],
];

interface Session {
  accessToken: string;
  user: { role: UserRole };
  tenant: { type: TenantType };
}

const db = new PrismaClient();

describe('The pages of the demo schools (e2e)', () => {
  let harness: AccountsHarness;

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: instantAt(DAYS[0][1], OPENED_AT) });
    harness = await AccountsHarness.start('demo-pages');
    await ensureSubscriptionPlans(db);
  });

  afterAll(async () => {
    const schools = await db.tenant.findMany({ where: { slug: { in: [...DEMO_SCHOOL_SLUGS] } } });
    await deleteSchools(
      db,
      schools.map(({ id }) => id),
    );
    vi.useRealTimers();
    await harness.stop();
    await db.$disconnect();
  });

  async function read(session: Session, path: string): Promise<{ status: number; body: Row }> {
    return harness.http.get(`/api/${path}`).set('Authorization', `Bearer ${session.accessToken}`);
  }

  function rowsOf(body: Row | Row[], { rowsIn = 'items', isOneThing }: Partial<DemoPage> = {}) {
    if (Array.isArray(body)) return body;
    return isOneThing ? [body] : ((body[rowsIn] ?? []) as Row[]);
  }

  async function visitOf(session: Session, day: string): Promise<Visit> {
    const classes = rowsOf((await read(session, 'classes?mine=true')).body);
    const talks = rowsOf((await read(session, 'messaging/conversations')).body);
    return {
      clock: clockAt(instantAt(day, OPENED_AT)),
      classId: String(classes[0]?.id),
      conversationId: String(talks[0]?.id),
    };
  }

  describe.each(DAYS)('on %s, %s', (_, day) => {
    beforeAll(async () => {
      vi.setSystemTime(instantAt(day, WRITTEN_AT));
      await resetDemoSchools(db, new Date());
      vi.setSystemTime(instantAt(day, OPENED_AT));
    });

    it.each(DEMO_PERSONAS)('are all filled for the account %s', async (persona) => {
      const opened = await harness.http.post('/api/auth/demo-login').send({ persona }).expect(200);
      const session = opened.body as Session;
      const pages = demoPages(await visitOf(session, day)).filter(
        ({ roles, only = session.tenant.type }) =>
          roles.includes(session.user.role) && only === session.tenant.type,
      );

      const empty: string[] = [];
      for (const page of pages) {
        const { status, body } = await read(session, page.path);
        const rows = rowsOf(body, page);
        const isFilled = status === 200 && rows.length > 0 && (page.shows?.(rows) ?? true);
        if (!isFilled) empty.push(`${page.page}: ${status} on ${page.path}, ${rows.length} rows`);
      }

      expect(empty).toEqual([]);
      expect(pages.length).toBeGreaterThanOrEqual(PAGES_AT_LEAST);
    });
  });
});
