import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import type { DailyLog } from '@/lib/api/journal';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import JournalPage from '../page';

const CLASSES = {
  items: [{ id: 'c1', name: 'المجموعة الأولى', level: 'الأولى', schoolYear: '2026-2027' }],
  total: 1,
};
const ENTRY: DailyLog = {
  id: 'e1',
  studentId: 's1',
  studentName: 'سلمى بن علي',
  date: '2026-10-15',
  // The usual answers are stored in French, whatever the language of who chose them.
  meals: "N'a pas mangé",
  nap: 'Plus de 2 h',
  mood: 'UPSET',
  bathroom: 'مرتان',
  activitiesNote: 'رسم بالأصابع',
  generalNote: 'يوم هادئ',
  photoUrl: 'https://assets.example.test/journal/t1/photo.jpg',
  authorId: 'u1',
  createdAt: '',
  updatedAt: '',
};
const ROUTES = {
  '/api/classes': () => CLASSES,
  '/api/journal': () => ({ items: [ENTRY], total: 60 }),
  '/api/students/directory': () => ({
    items: [{ id: 's1', firstName: 'سلمى', lastName: 'بن علي', classId: 'c1', className: null }],
    total: 1,
  }),
  '/api/attendance/sheet': () => ({
    classId: 'c1',
    className: 'المجموعة الأولى',
    date: '2026-10-15',
    lastSaved: null,
    lines: ['سلمى', 'ياسين'].map((firstName, i) => ({
      studentId: `s${i + 1}`,
      firstName,
      lastName: 'بن علي',
      status: i === 1 ? 'ABSENT' : null,
      notes: null,
      recordedIn: null,
    })),
  }),
};

const [ADD, FILL] = [0, 1];
const pressHeader = async (user: UserEvent, button: number) =>
  user.click((await screen.findAllByRole('button'))[button] as HTMLElement);

readsInArabic('The entries of a day, one being removed', {
  role: 'TEACHER',
  page: () => <JournalPage />,
  routes: ROUTES,
  open: async (user) => {
    const [, remove] = within(await screen.findByRole('article')).getAllByRole('button');
    await user.click(remove as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('The journal filled for a whole class', {
  role: 'TEACHER',
  page: () => <JournalPage />,
  routes: ROUTES,
  open: async (user) => {
    await pressHeader(user, FILL);
    await user.selectOptions(
      (await screen.findAllByRole('combobox')).at(-1) as HTMLElement,
      'SICK',
    );
    // Back to the entries, which say that something is left to save.
    await pressHeader(user, FILL);
    await screen.findByRole('status');
    await pressHeader(user, FILL);
  },
});

readsInArabic('An entry being written', {
  role: 'TEACHER',
  page: () => <JournalPage />,
  routes: ROUTES,
  open: async (user) => {
    await pressHeader(user, ADD);
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getAllByRole('button').at(-1) as HTMLElement);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('The journal of a family', {
  role: 'PARENT',
  page: () => <JournalPage />,
  routes: ROUTES,
});
