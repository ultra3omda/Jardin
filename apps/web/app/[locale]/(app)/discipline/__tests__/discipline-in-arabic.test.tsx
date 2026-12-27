import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import type { DisciplineIncident } from '@/lib/api/discipline';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import DisciplinePage from '../page';

const TALKING: DisciplineIncident = {
  id: 'i1',
  studentId: 's1',
  studentName: 'سلمى بن علي',
  classId: 'c1',
  type: 'MINOR',
  occurredAt: '2026-10-14T00:00:00.000Z',
  description: 'كثرة الكلام أثناء الإملاء.',
  sanction: null,
  status: 'OPEN',
  resolutionNote: null,
  resolvedAt: null,
  reportedById: 'u1',
  resolvedById: null,
  createdAt: '',
  updatedAt: '',
};
const incidents = [
  TALKING,
  { ...TALKING, id: 'i2', type: 'MAJOR', sanction: 'إنذار كتابي' },
  { ...TALKING, id: 'i3', type: 'SUSPENSION', status: 'RESOLVED' },
];
const direction = {
  role: 'SCHOOL_ADMIN',
  page: () => <DisciplinePage />,
  routes: {
    '/api/discipline': () => ({ items: incidents, total: 60, openCount: 31, resolvedCount: 29 }),
  },
} as const;

/** The buttons of the first line, which is still open: change, resolve, remove. */
const pressInLine = async (user: UserEvent, button: number) => {
  const [, row] = await screen.findAllByRole('row');
  await chooseByPlace(user, button, { inside: row });
  return within(await screen.findByRole('dialog'));
};
const pressLast = async (user: UserEvent, scope: ReturnType<typeof within>) =>
  user.click(scope.getAllByRole('button').at(-1) as HTMLElement);

readsInArabic('The incidents of a school, one about to be resolved', {
  ...direction,
  open: async (user) => pressInLine(user, 1),
});

readsInArabic('An incident about to be removed', {
  ...direction,
  open: async (user) => pressInLine(user, 2),
});

readsInArabic('An incident being corrected, with nothing left in it', {
  ...direction,
  open: async (user) => {
    const dialog = await pressInLine(user, 0);
    fireEvent.change(dialog.getAllByRole('textbox')[0] as HTMLElement, { target: { value: '' } });
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('An incident being reported, sent without anything', {
  ...direction,
  role: 'TEACHER',
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    const dialog = within(await screen.findByRole('dialog'));
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('The incidents that are resolved, when there is none', {
  ...direction,
  routes: { '/api/discipline': () => ({ items: [], total: 0, openCount: 1, resolvedCount: 0 }) },
  open: async (user) => user.selectOptions(await screen.findByRole('combobox'), 'RESOLVED'),
});

readsInArabic('The incidents a parent reads', { ...direction, role: 'PARENT' });
