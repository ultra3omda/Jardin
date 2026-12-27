import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ARABIC_GRADEBOOK } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import EvaluationsPage from '../page';

const press = async (user: UserEvent, buttons: HTMLElement[], nth: number) =>
  user.click(buttons.at(nth) as HTMLElement);
/** The buttons of the first line: change, then remove. */
const pressInLine = async (user: UserEvent, nth: number) => {
  const [, row] = await screen.findAllByRole('row');
  await chooseByPlace(user, nth, { inside: row });
  return within(await screen.findByRole('dialog'));
};
const list = {
  role: 'TEACHER',
  page: () => <EvaluationsPage />,
  routes: { ...ARABIC_GRADEBOOK, '/api/evaluations/e1': () => refuse(503) },
  inKindergarten: false,
} as const;

readsInArabic('The assessments of a teacher, one being removed', {
  ...list,
  open: async (user) => pressInLine(user, -1),
});

readsInArabic('An assessment being corrected, with a title and a date that are missing', {
  ...list,
  open: async (user) => {
    const dialog = await pressInLine(user, 0);
    dialog.getAllByRole('textbox').forEach((field) => {
      fireEvent.change(field, { target: { value: '' } });
    });
    await press(user, dialog.getAllByRole('button'), -1);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('A new assessment, sent without anything', {
  ...list,
  open: async (user) => {
    await press(user, await screen.findAllByRole('button'), 0);
    const dialog = within(await screen.findByRole('dialog'));
    await dialog.findAllByRole('combobox');
    await press(user, dialog.getAllByRole('button'), -1);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('A new assessment of a class without terms, on a day out of them', {
  ...list,
  routes: { ...ARABIC_GRADEBOOK, '/api/grade-periods': () => ({ items: [], total: 0 }) },
  open: async (user) => {
    await press(user, await screen.findAllByRole('button'), 0);
    const dialog = within(await screen.findByRole('dialog'));
    const [classes] = await dialog.findAllByRole('combobox');
    await user.selectOptions(classes as HTMLElement, 'c1');
  },
});
