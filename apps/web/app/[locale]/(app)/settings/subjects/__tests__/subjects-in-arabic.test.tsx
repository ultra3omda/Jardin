import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ARABIC_GRADEBOOK } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import SubjectsSettingsPage from '../page';

const settings = {
  role: 'SCHOOL_ADMIN',
  page: () => <SubjectsSettingsPage />,
  routes: {
    ...ARABIC_GRADEBOOK,
    '/api/subjects/m1': () => refuse(503),
    '/api/subjects/m2': () => refuse(503),
    '/api/subjects/m3': () => refuse(503),
  },
  inKindergarten: false,
} as const;
/** The buttons of a line: change, then archive or remove. */
const pressInLine = async (user: UserEvent, line: number, button: number) => {
  const row = (await screen.findAllByRole('row'))[line] as HTMLElement;
  await chooseByPlace(user, button, { inside: row });
  return within(await screen.findByRole('dialog'));
};
const pressLast = async (user: UserEvent, scope: ReturnType<typeof within>) =>
  user.click(scope.getAllByRole('button').at(-1) as HTMLElement);

readsInArabic('A subject that is used, being archived', {
  ...settings,
  open: async (user) => pressInLine(user, 1, 1),
});

readsInArabic('A subject that the API does not remove', {
  ...settings,
  open: async (user) => {
    await pressLast(user, await pressInLine(user, 2, 1));
    await screen.findByRole('alert');
  },
});

readsInArabic('A subject being corrected', {
  ...settings,
  open: async (user) => pressInLine(user, 1, 0),
});

readsInArabic('A new subject, sent with nothing right', {
  ...settings,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    const dialog = within(await screen.findByRole('dialog'));
    const [, emoji, coefficient, levels] = dialog.getAllByRole('textbox');
    await user.type(emoji as HTMLElement, 'رياضيات كثيرة');
    await user.type(levels as HTMLElement, 'ث'.repeat(31));
    await user.clear(coefficient as HTMLElement);
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('An archived subject that the API does not bring back', {
  ...settings,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
    await screen.findByRole('alert');
  },
});
