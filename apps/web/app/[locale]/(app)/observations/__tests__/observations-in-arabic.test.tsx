import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';

import type { Observation } from '@/lib/api/observations';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import ObservationsPage from '../page';

const PHOTO = 'https://assets.example.test/observations/t1/1.jpg';
const FILM = 'https://assets.example.test/observations/t1/2.mp4';
const TALE: Observation = {
  id: 'o1',
  studentId: 's1',
  studentName: 'سلمى بن علي',
  authorId: 'u1',
  authorName: 'ليلى منصور',
  category: 'MOTRICITE',
  title: 'تروي قصة كاملة',
  content: 'روت القصة من البداية إلى النهاية.',
  observedAt: '2026-10-14T23:30:00.000Z',
  visibleToParent: false,
  batchId: null,
  media: [
    { id: 'm1', kind: 'PHOTO', url: PHOTO },
    { id: 'm2', kind: 'VIDEO', url: FILM },
  ],
  canChange: true,
};
const DRAWING: Observation = { ...TALE, id: 'o2', title: 'رسم', visibleToParent: true, media: [] };
const ROUTES = {
  '/api/observations/feed': () => ({ items: [TALE, DRAWING], total: 60 }),
  '/api/classes': () => ({
    items: [{ id: 'c1', name: 'المجموعة الأولى', level: 'الأولى', schoolYear: '2026-2027' }],
    total: 1,
  }),
  '/api/students/directory': () => ({
    items: [{ id: 's1', firstName: 'سلمى', lastName: 'بن علي', classId: 'c1', className: null }],
    total: 1,
  }),
};
const staff = { role: 'TEACHER', page: () => <ObservationsPage />, routes: ROUTES } as const;

/** The buttons under an observation: show or hide; in its menu: change, remove. */
const pressUnder = async (user: UserEvent, card: number, button: number) => {
  const shown = (await screen.findAllByRole('article'))[card] as HTMLElement;
  await user.click(within(shown).getAllByRole('button')[button] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};
const chooseUnder = async (user: UserEvent, card: number, item: number) => {
  const inside = (await screen.findAllByRole('article'))[card];
  await chooseByPlace(user, item, { inside });
  return within(await screen.findByRole('dialog'));
};
const openNew = async (user: UserEvent) => {
  await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};
const pressLast = async (user: UserEvent, scope: ReturnType<typeof within>) =>
  user.click(scope.getAllByRole('button').at(-1) as HTMLElement);

readsInArabic('An observation about to be shown to the parents', {
  ...staff,
  open: async (user) => pressUnder(user, 0, 0),
});

readsInArabic('An observation about to be hidden from the parents', {
  ...staff,
  open: async (user) => pressUnder(user, 1, 0),
});

readsInArabic('An observation that the parents read, about to be removed', {
  ...staff,
  open: async (user) => chooseUnder(user, 1, -1),
});

readsInArabic('An observation being corrected, without a title', {
  ...staff,
  open: async (user) => {
    const dialog = await chooseUnder(user, 0, 0);
    fireEvent.change(dialog.getAllByRole('textbox')[0] as HTMLElement, { target: { value: '' } });
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('A new observation, sent without anything', {
  ...staff,
  open: async (user) => {
    const dialog = await openNew(user);
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('A new observation about several children, none of whom is chosen', {
  ...staff,
  open: async (user) => {
    const dialog = await openNew(user);
    await user.click(within(dialog.getByRole('group')).getAllByRole('button')[1] as HTMLElement);
    const classes = dialog.getAllByRole('combobox')[0] as HTMLSelectElement;
    await vi.waitFor(() => expect(classes).toBeEnabled());
    await user.selectOptions(classes, 'c1');
    await user.click(await dialog.findByRole('checkbox', { name: /سلمى/ }));
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('The observations a parent reads', { ...staff, role: 'PARENT' });
