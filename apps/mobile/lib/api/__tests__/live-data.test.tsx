/** What others write during the day must not wait five minutes to appear. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { endSession, openSession } from '@/lib/auth/session';
import { refetchStaleQueries } from '@/lib/query-client';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';
import { useAnnouncements } from '../announcements';
import { useBillingStats, useInvoices } from '../billing';
import { useMyGrades } from '../evaluations';
import { useChildrenHomework, useHomeworkList } from '../homework';
import { useMyInvoices } from '../parent';
import { useJournal } from '../school-life';

const MINUTE = 60_000;

function Display({ useData }: { useData: () => unknown }) {
  useData();
  return null;
}

beforeEach(async () => {
  useFakeClock();
  await openSession(sessionOf(PARENT, 'current'));
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it.each([
  ['the journal of the day', useJournal, 'GET /api/journal'],
  ['the homework of the children', useChildrenHomework, 'GET /api/homework/my-children'],
  ['the homework of a class', () => useHomeworkList(), 'GET /api/homework'],
  ['the grades of the children', useMyGrades, 'GET /api/evaluations/my-grades'],
  ['the invoices of a family', useMyInvoices, 'GET /api/billing/my-invoices'],
  ['the invoices of the school', useInvoices, 'GET /api/billing/invoices'],
  ['the income of the school', useBillingStats, 'GET /api/billing/stats'],
  ['the announcements', useAnnouncements, 'GET /api/announcements'],
])('reloads %s when it is displayed again a minute later', async (_, useData, route) => {
  const api = installFakeApi({ [route]: () => json(200, { items: [], total: 0 }) });
  const screen = await render(
    <WithQueries>
      <Display useData={useData} />
    </WithQueries>,
  );
  expect(api.callsTo(route)).toHaveLength(1);

  await screen.wait(MINUTE);
  await screen.run(refetchStaleQueries);

  expect(api.callsTo(route)).toHaveLength(2);
});
