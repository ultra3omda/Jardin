import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ARABIC_GRADEBOOK, WITHOUT_TERMS } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import StudentBulletinPage from '../../students/[id]/bulletin/page';
import BulletinsPage from '../page';

const chooseClass = async (user: UserEvent) => {
  await screen.findAllByRole('option');
  await user.selectOptions(screen.getAllByRole('combobox')[0] as HTMLElement, 'c1');
};
/** The first button of a line downloads the card, the second issues it. */
const pressInLine = async (user: UserEvent, line: number, button: number) => {
  const row = (await screen.findAllByRole('row'))[line] as HTMLElement;
  await user.click(within(row).getAllByRole('button')[button] as HTMLElement);
};
const school = { role: 'SCHOOL_ADMIN', routes: ARABIC_GRADEBOOK, inKindergarten: false } as const;

readsInArabic('The report cards of a class, none being chosen', {
  ...school,
  page: () => <BulletinsPage />,
});

readsInArabic('The report cards of a class, one being replaced', {
  ...school,
  page: () => <BulletinsPage />,
  open: async (user) => {
    await chooseClass(user);
    await pressInLine(user, 1, 1);
    await screen.findByRole('dialog');
  },
});

readsInArabic('The report cards of a class, those that are missing being issued', {
  ...school,
  page: () => <BulletinsPage />,
  open: async (user) => {
    await chooseClass(user);
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('The report cards of a class without terms', {
  ...school,
  page: () => <BulletinsPage />,
  routes: { ...ARABIC_GRADEBOOK, ...WITHOUT_TERMS },
  open: chooseClass,
});

readsInArabic('The report card of a student, being issued', {
  ...school,
  page: () => <StudentBulletinPage params={{ id: 's2', locale: 'ar' }} />,
  routes: { ...ARABIC_GRADEBOOK, '/api/students/s2': ARABIC_GRADEBOOK['/api/students/s1'] },
  open: async (user) => {
    await pressInLine(user, 1, 1);
    await screen.findByRole('dialog');
  },
});

readsInArabic('The report card of a student without a class', {
  ...school,
  page: () => <StudentBulletinPage params={{ id: 's1', locale: 'ar' }} />,
  routes: {
    '/api/students/s1': () => ({
      ...ARABIC_GRADEBOOK['/api/students/s1'](),
      classId: null,
      classroom: '',
    }),
  },
});

readsInArabic('The report cards of a family, one that cannot be downloaded', {
  role: 'PARENT',
  page: () => <BulletinsPage />,
  routes: { ...ARABIC_GRADEBOOK, '/api/bulletins/s1/t2/pdf': () => refuse(503) },
  open: async (user) => {
    await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
    await screen.findByRole('alert');
  },
  inKindergarten: false,
});
