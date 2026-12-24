import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, press } from '@/lib/test-utils/without-words';

import { StudentDetail } from '../[id]/student-detail';
import { ARABIC_STUDENTS, LINA, LINK } from './an-arabic-student';

const file = {
  role: 'SCHOOL_ADMIN',
  routes: ARABIC_STUDENTS,
  page: () => <StudentDetail id="s1" />,
} as const;

/** The buttons of the header come first: correct, archive. Those of the parents come last. */
const CORRECT = 0;
const ARCHIVE = 1;
const lastWindow = async (user: UserEvent) => {
  await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The file of a pupil, about to be archived', {
  ...file,
  open: async (user) => openWindow(user, ARCHIVE),
});

readsInArabic('The file of a pupil whose parent is about to be unlinked', {
  ...file,
  open: lastWindow,
});

readsInArabic('A file whose main contact has closed their account', {
  ...file,
  routes: {
    ...ARABIC_STUDENTS,
    '/api/parent-relations': () => ({
      items: [
        { ...LINK, parent: { ...LINK.parent, isActive: false } },
        { ...LINK, id: 'l2', parentUserId: 'p2', isPrimaryContact: false },
      ],
      total: 2,
    }),
  },
});

readsInArabic('A parent being linked, nobody chosen', {
  ...file,
  open: async (user) => {
    const dialog = await openWindow(user, 2);
    await user.click(dialog.getAllByRole('button').at(-1) as HTMLElement);
    await dialog.findByRole('alert');
  },
});

readsInArabic('A file being corrected, its class changed and its name emptied', {
  ...file,
  open: async (user) => {
    await press(user, CORRECT);
    await screen.findByRole('option', { name: /الأولى ب/ });
    await user.clear(screen.getAllByRole('textbox')[0] as HTMLElement);
    await user.selectOptions(screen.getAllByRole('combobox')[3] as HTMLElement, 'c2');
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findAllByRole('alert');
  },
});

readsInArabic('A file being corrected, the pupil having left', {
  ...file,
  open: async (user) => {
    await press(user, CORRECT);
    await user.selectOptions(screen.getAllByRole('combobox')[4] as HTMLElement, 'ALUMNI');
  },
});

readsInArabic('An archived file', {
  ...file,
  routes: {
    ...ARABIC_STUDENTS,
    '/api/students/s1': () => ({ ...LINA, archivedAt: '2026-11-30T09:00:00.000Z' }),
  },
});

readsInArabic('The file of a pupil who left', {
  ...file,
  routes: { ...ARABIC_STUDENTS, '/api/students/s1': () => ({ ...LINA, status: 'ALUMNI' }) },
});

readsInArabic('The file of a pupil without a class, as a teacher reads it', {
  ...file,
  role: 'TEACHER',
  routes: { ...ARABIC_STUDENTS, '/api/students/s1': () => ({ ...LINA, classroom: '' }) },
});

readsInArabic('A file that does not exist any more', {
  ...file,
  routes: { ...ARABIC_STUDENTS, '/api/students/s1': () => refuse(404) },
});
