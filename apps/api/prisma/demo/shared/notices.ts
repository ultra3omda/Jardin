/**
 * What the accounts of the demo buttons were told. Each notification comes from
 * something the school really holds, at the hour it happened, with the words and
 * the links of the notifications of Klasso.
 */
import { instantAt } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';
import { demoAccounts } from './notice';
import { NOTICES_OF_ALL } from './notices-of-all';
import { NOTICES_OF_FAMILY } from './notices-of-family';

const READ_AFTER_MS = 60 * 60_000;

export function noticeRows(school: DemoSchool, rows: SchoolRows): SchoolRows {
  const accounts = demoAccounts(school);
  const nameOf = (userId: string): string => {
    const account = accounts.find(({ id }) => id === userId);
    const other = rows.User?.find(({ id }) => id === userId);
    return account?.name ?? `${other?.firstName} ${other?.lastName}`;
  };
  const told = { school, rows, nameOf };
  const unreadSince = instantAt(school.clock.pastDays[1], '00:00');
  const readAfter = (at: Date) =>
    at < unreadSince ? new Date(at.getTime() + READ_AFTER_MS) : null;
  return {
    Notification: [...NOTICES_OF_ALL, ...NOTICES_OF_FAMILY]
      .flatMap((read) => read(told))
      .filter(({ to }) => accounts.some(({ id }) => id === to))
      .map(({ to, about, at, readAt = readAfter(at), ...text }) => ({
        id: school.rowId('notice', to, about),
        userId: to,
        ...text,
        createdAt: at,
        readAt,
      })),
  };
}
