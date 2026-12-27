import { screen } from '@testing-library/react';

import { readsInArabic } from '@/lib/test-utils/in-arabic';

import AbsencesPage from '../page';

const CLASSES = {
  items: [
    { id: 'c1', name: 'الأولى أ', level: 'الأولى', schoolYear: '2026-2027' },
    { id: 'c2', name: 'الأولى ب', level: 'الأولى', schoolYear: '2025-2026' },
  ],
  total: 2,
};
const line = (studentId: string, firstName: string, rest = {}) => ({
  studentId,
  firstName,
  lastName: 'بن علي',
  ...{ status: null, notes: null, recordedIn: null },
  ...rest,
});
const SHEET = {
  classId: 'c1',
  className: 'الأولى أ',
  date: '2026-10-15',
  lastSaved: { at: '2026-10-15T07:12:00.000Z', by: 'منى' },
  lines: [
    line('s1', 'سلمى', { status: 'ABSENT', notes: 'شهادة طبية' }),
    line('s2', 'ياسين', {
      status: 'PRESENT',
      recordedIn: { classId: 'c2', name: 'الأولى ب', schoolYear: '2025-2026' },
    }),
    line('s3', 'مريم'),
  ],
};
const ROUTES = {
  '/api/classes': ({ searchParams }: URL) =>
    searchParams.get('mine') ? { items: [CLASSES.items[0]], total: 1 } : CLASSES,
  '/api/attendance/sheet': () => SHEET,
};

readsInArabic('The roll call of a teacher', {
  role: 'TEACHER',
  page: () => <AbsencesPage />,
  routes: ROUTES,
  // A mark that is not saved, then another day: the page asks what to do.
  open: async (user) => {
    // The first pupil is recorded away: marked late, by the name of the state and not by its place.
    const states = (await screen.findAllByRole('radio')) as HTMLInputElement[];
    await user.click(states.find(({ value }) => value === 'LATE') as HTMLElement);
    await user.selectOptions(screen.getAllByRole('combobox')[0] as HTMLElement, 'c2');
    await screen.findByRole('dialog');
  },
});

readsInArabic('A class without pupils', {
  role: 'SCHOOL_ADMIN',
  page: () => <AbsencesPage />,
  routes: { ...ROUTES, '/api/attendance/sheet': () => ({ ...SHEET, lines: [] }) },
});

readsInArabic('The roll call read by the staff', {
  role: 'STAFF',
  page: () => <AbsencesPage />,
  routes: ROUTES,
});

readsInArabic("The attendance of a parent's children", {
  role: 'PARENT',
  page: () => <AbsencesPage />,
  routes: {
    '/api/attendance/my-children': () => ({
      items: [
        {
          studentId: 's1',
          studentName: 'سلمى بن علي',
          date: '2026-10-14',
          status: 'LATE',
          notes: 'ازدحام',
        },
      ],
      total: 61,
    }),
  },
});
