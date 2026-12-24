import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ARABIC_GRADEBOOK } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import GradePeriodsSettingsPage from '../page';

const settings = {
  role: 'SCHOOL_ADMIN',
  page: () => <GradePeriodsSettingsPage />,
  routes: { ...ARABIC_GRADEBOOK, '/api/grade-periods/t1': () => refuse(503) },
  inKindergarten: false,
} as const;
/** The buttons of a line: close or reopen, change, remove. The first term is closed. */
const pressInLine = async (user: UserEvent, line: number, button: number) => {
  const row = (await screen.findAllByRole('row'))[line] as HTMLElement;
  await user.click(within(row).getAllByRole('button')[button] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};
const pressLast = async (user: UserEvent, scope: ReturnType<typeof within>) =>
  user.click(scope.getAllByRole('button').at(-1) as HTMLElement);

readsInArabic('A term being closed', {
  ...settings,
  open: async (user) => pressInLine(user, 2, 0),
});

readsInArabic('A term being reopened', {
  ...settings,
  open: async (user) => pressInLine(user, 1, 0),
});

readsInArabic('A term that the API does not remove', {
  ...settings,
  open: async (user) => {
    await pressLast(user, await pressInLine(user, 1, 2));
    await screen.findByRole('alert');
  },
});

readsInArabic('A new term, sent without anything', {
  ...settings,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    const dialog = within(await screen.findByRole('dialog'));
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('A term being corrected, whose dates are not of its year', {
  ...settings,
  open: async (user) => {
    const dialog = await pressInLine(user, 2, 1);
    const [start] = Array.from(document.querySelectorAll('input[type="date"]'));
    await user.clear(start as HTMLElement);
    await user.type(start as HTMLElement, '2028-01-04');
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});
