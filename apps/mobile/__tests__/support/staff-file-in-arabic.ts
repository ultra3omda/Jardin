/** The staff file of a school that writes in Arabic: a Latin word left on a screen comes from the app. */
import { Written } from '@/components/ui/written';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';

import { listOf, type Routes } from './in-language';

export const LEILA = {
  userId: 'leila',
  employeeName: 'ليلى منصور',
  employeeActive: true,
  employeeHasAccess: true,
};
export const SAMI_WHO_LEFT = {
  userId: 'sami',
  employeeName: 'سامي الغربي',
  employeeActive: false,
  employeeHasAccess: true,
};

const account = (id: string, firstName: string, lastName: string) => ({
  id,
  firstName,
  lastName,
  email: `${id}@school.test`,
  createdAt: '2026-09-01T08:00:00.000Z',
  deletedAt: null as string | null,
});

export const STAFF_IN_ARABIC: Routes = {
  'GET /api/users/teachers': () => listOf(account('leila', 'ليلى', 'منصور')),
  'GET /api/users/staff': () =>
    listOf({
      ...account('sami', 'سامي', 'الغربي'),
      deletedAt: '2026-10-15T09:00:00.000Z',
    }),
};

/** What the school answers when it does not do what it is asked. */
export const refusedInArabic = () => json(409, { code: 'ANY', message: 'سبب الرفض.' });

/** What people wrote: its lines are kept, and each one runs its own way. */
export const writtenOn = (screen: Screen): string[] =>
  screen.root.findAll(({ type }) => type === Written).map(({ props }) => props.children as string);

/** These words are on the screen, and none in Latin letters. */
export function expectArabic(screen: Screen, ...texts: string[]): void {
  const written = screen.texts().join('\n');
  for (const text of texts) expect(written).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}
