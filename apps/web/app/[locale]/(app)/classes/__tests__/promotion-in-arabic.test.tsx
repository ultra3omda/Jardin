import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';

import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ClassPromotionPage from '../promotion/page';
import { ARABIC_CLASS, ARABIC_SCHOOL, NEXT_CLASS } from './an-arabic-class';

const LEAVING = {
  ...ARABIC_CLASS,
  id: 'c6',
  name: 'السادسة أ',
  level: 'السنة السادسة',
  studentCount: 1,
};
const row = {
  fromClassId: 'c1',
  fromClassName: 'الأولى أ',
  studentCount: 24,
  action: 'PROMOTE',
  toClassId: 'c2',
  toClassName: 'الثانية أ',
  isTargetMissing: false,
};
const left = (studentId: string, reason: string) => ({
  studentId,
  firstName: 'سلمى',
  lastName: 'بن علي',
  className: reason === 'NO_CLASS' ? null : 'الثالثة ب',
  schoolYear: null,
  reason,
});
const PREVIEW = {
  plan: [
    row,
    { ...row, fromClassId: 'c6', action: 'GRADUATE', toClassId: null, toClassName: null },
    { ...row, fromClassId: 'c7', action: 'SKIP', toClassId: null, toClassName: null },
  ],
  total: 25,
  leftBehind: ['NO_CLASS', 'CLASS_DELETED', 'CLASS_IGNORED', 'OTHER_YEAR'].map((reason, index) =>
    left(`s${index}`, reason),
  ),
};
const past = {
  id: 'p1',
  fromYear: '2025-2026',
  toYear: '2026-2027',
  studentCount: 51,
  executedAt: '2026-07-02T09:00:00.000Z',
  executedBy: { firstName: 'ليلى', lastName: 'منصور' },
  undoneAt: null,
  canBeUndone: true,
};
const routes = {
  ...ARABIC_SCHOOL,
  '/api/classes': () => ({ items: [ARABIC_CLASS, LEAVING, NEXT_CLASS], total: 3 }),
  '/api/classes/promote/history': () => ({
    items: [
      past,
      { ...past, id: 'p2', canBeUndone: false, undoneAt: '2026-07-03T09:00:00.000Z' },
      { ...past, id: 'p3', canBeUndone: false, executedBy: null },
    ],
  }),
  '/api/classes/promote/preview': () => PREVIEW,
  '/api/classes/promote/commit': () => ({ promoted: 25, graduated: 1, logId: 'p4' }),
};
const direction = { role: 'SCHOOL_ADMIN', page: () => <ClassPromotionPage />, routes } as const;

/** The step on the screen, and its last button, which leads to the next one. */
const step = async () => within((await screen.findAllByRole('region'))[0] as HTMLElement);
const goOn = async (user: UserEvent) =>
  user.click((await step()).getAllByRole('button').at(-1) as HTMLElement);
/** Sends the first class to the next one, and one pupil out of the school. */
const chooseTargets = async (user: UserEvent) => {
  await goOn(user);
  const [ofTheClass, ofThePupil, pupil] = [
    (await step()).getAllByRole('combobox')[0],
    (await step()).getAllByRole('combobox').at(-1),
    (await step()).getAllByRole('combobox').at(-2),
  ];
  await user.selectOptions(ofTheClass as HTMLElement, 'c2');
  await user.click(pupil as HTMLElement);
  await user.click(await screen.findByRole('option', { name: /سلمى/ }));
  await user.selectOptions(ofThePupil as HTMLElement, 'c2');
  await user.click((await step()).getAllByRole('button').at(-3) as HTMLElement);
};

readsInArabic('The years of a promotion, and those already done', direction);

readsInArabic('Where each class goes', { ...direction, open: chooseTargets });

readsInArabic('Where each class goes, when the next year has no class', {
  ...direction,
  routes: { ...routes, '/api/classes': () => ({ items: [ARABIC_CLASS], total: 1 }) },
  open: goOn,
});

readsInArabic('What a promotion would do', {
  ...direction,
  open: async (user) => {
    await chooseTargets(user);
    await goOn(user);
    await screen.findByRole('table');
  },
});

readsInArabic('A promotion that moves nobody', {
  ...direction,
  routes: {
    ...routes,
    '/api/classes/promote/preview': () => ({
      plan: [{ ...row, toClassName: null, isTargetMissing: true }],
      total: 0,
      leftBehind: [],
    }),
  },
  open: async (user) => {
    await goOn(user);
    await goOn(user);
    await screen.findByRole('table');
  },
});

readsInArabic('A promotion once it is done', {
  ...direction,
  open: async (user) => {
    await goOn(user);
    await goOn(user);
    await screen.findByRole('table');
    await goOn(user);
    await vi.waitFor(() => expect(screen.queryByRole('table')).toBeNull());
  },
});

readsInArabic('A promotion about to be undone', {
  ...direction,
  open: async (user) => {
    // Only the latest promotion can be undone. Its button is the last of the page, once the
    // earlier ones are there, below the steps.
    await vi.waitFor(() => expect(screen.getAllByRole('list')).toHaveLength(2));
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('What the others read about promotions', { ...direction, role: 'TEACHER' });
