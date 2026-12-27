import { fireEvent, screen, within } from '@testing-library/react';

import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import HomeworkDetailPage from '../[id]/page';
import HomeworkPage from '../page';

const HOMEWORK = {
  id: 'h1',
  classId: 'c1',
  className: 'الأولى أ',
  subjectId: 'm1',
  subjectName: 'القراءة',
  title: 'نص الصفحة 12',
  instructions: 'اقرأ النص ثم أجب.',
  attachmentUrl: 'https://assets.example.test/homework/t1/sheet.pdf',
  dueDate: '2026-10-22T00:00:00.000Z',
  createdById: 'user-TEACHER',
  submissionCount: 3,
  submittedCount: 2,
  createdAt: '',
  updatedAt: '',
};
const line = (studentId: string, studentName: string, rest = {}) => ({
  id: '',
  studentId,
  studentName,
  inClass: true,
  status: 'PENDING',
  submittedAt: null,
  feedback: null,
  ...rest,
});
const ROUTES = {
  '/api/homework': (_url: URL, init?: RequestInit) =>
    init?.method === 'POST' ? refuse(503) : { items: [HOMEWORK], total: 60 },
  '/api/homework/h1': () => ({
    homework: HOMEWORK,
    submissions: [line('s1', 'سلمى'), line('s2', 'ياسين', { inClass: false, status: 'LATE' })],
  }),
  '/api/homework/h1/submissions': () => refuse(503),
  '/api/classes': () => ({
    items: [{ id: 'c1', name: 'الأولى أ', level: 'الأولى', schoolYear: '2026-2027' }],
    total: 1,
  }),
  '/api/subjects': () => ({ items: [{ id: 'm1', name: 'القراءة', emoji: '📖' }], total: 1 }),
};
const lastButton = (scope: ReturnType<typeof within>, fromTheEnd = 1) =>
  scope.getAllByRole('button').at(-fromTheEnd) as HTMLElement;

readsInArabic('The homework of the classes, one being removed', {
  role: 'TEACHER',
  page: () => <HomeworkPage />,
  routes: ROUTES,
  open: async (user) => {
    const [, row] = await screen.findAllByRole('row');
    await chooseByPlace(user, -1, { inside: row });
    await screen.findByRole('dialog');
  },
});

readsInArabic('Homework being corrected', {
  role: 'TEACHER',
  page: () => <HomeworkPage />,
  routes: ROUTES,
  open: async (user) => {
    const [, row] = await screen.findAllByRole('row');
    await chooseByPlace(user, 0, { inside: row });
    const dialog = within(await screen.findByRole('dialog'));
    dialog.getAllByRole('textbox').forEach((field) => {
      fireEvent.change(field, { target: { value: '' } });
    });
    await user.click(lastButton(dialog));
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('Homework being given', {
  role: 'TEACHER',
  page: () => <HomeworkPage />,
  routes: ROUTES,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('What a class has handed in', {
  role: 'TEACHER',
  page: () => <HomeworkDetailPage params={{ id: 'h1' }} />,
  routes: ROUTES,
  // Both a comment and a status that cannot be saved.
  open: async (user) => {
    const [, first, second] = await screen.findAllByRole('row');
    await user.selectOptions(within(first as HTMLElement).getByRole('combobox'), 'SUBMITTED');
    await user.type(within(second as HTMLElement).getByRole('textbox'), 'أحسنت');
    await user.click(within(second as HTMLElement).getByRole('button'));
    await screen.findAllByRole('alert');
  },
});

readsInArabic('The homework of a family', {
  role: 'PARENT',
  page: () => <HomeworkPage />,
  routes: {
    '/api/homework/my-children': ({ searchParams }) =>
      searchParams.get('page') === '2'
        ? refuse(503)
        : {
            items: (['PENDING', 'SUBMITTED', 'LATE'] as const).map((status, i) => ({
              ...HOMEWORK,
              id: `h${i}`,
              studentId: 's1',
              studentName: 'سلمى',
              status,
              recorded: i > 0,
            })),
            total: 60,
          },
  },
  open: async (user) => {
    await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
    await screen.findByRole('alert');
  },
});
