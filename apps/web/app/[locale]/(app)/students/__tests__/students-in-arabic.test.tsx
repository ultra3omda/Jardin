import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import type { ImportedRow } from '@/lib/api/students';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import EnrollmentsPage from '../../enrollments/page';

import BulkImportPage from '../bulk-import/page';
import NewStudentPage from '../new/page';
import StudentsPage from '../page';
import { ARABIC_STUDENTS, LINA } from './an-arabic-student';

const direction = { role: 'SCHOOL_ADMIN', routes: ARABIC_STUDENTS } as const;
const list = {
  ...direction,
  page: () => (
    <>
      <StudentsPage />
      <Toaster />
    </>
  ),
};

/** Everybody of the page is chosen: what can be done with them appears. */
const chooseAll = async (user: UserEvent) =>
  user.click((await screen.findAllByRole('checkbox'))[0] as HTMLElement);
const showArchive = (user: UserEvent) =>
  user.selectOptions(screen.getAllByRole('combobox').at(-1) as HTMLElement, 'ARCHIVED');
const search = (user: UserEvent) => user.type(screen.getByRole('searchbox'), 'زز');

readsInArabic('The pupils of a school, about to be archived', {
  ...list,
  open: async (user) => {
    await chooseAll(user);
    // The bar of what can be done holds, in this order, the export, the archive and the way out.
    const bar = screen.getAllByRole('status').find((node) => node.querySelector('button'));
    const [, archive] = within(bar as HTMLElement).getAllByRole('button');
    await user.click(archive as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('The archive, a pupil just brought back', {
  ...list,
  routes: { ...ARABIC_STUDENTS, '/api/students/s2/restore': () => LINA },
  open: async (user) => {
    await showArchive(user);
    const row = await screen.findByRole('row', { name: /نور/ });
    await user.click(within(row).getAllByRole('button')[0] as HTMLElement);
    await screen.findByText(/نور بن علي .*القوائم|Nour|نور بن علي est de retour/);
  },
});

readsInArabic('The pupils somebody looks for in vain', {
  ...list,
  routes: {
    ...ARABIC_STUDENTS,
    '/api/students': (url) =>
      url.searchParams.has('search')
        ? { items: [], total: 0, page: 1, pageSize: 25 }
        : ARABIC_STUDENTS['/api/students'](url),
  },
  open: async (user) => {
    await search(user);
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
  },
});

readsInArabic('The pupils a teacher sees', { ...list, role: 'TEACHER' });

const enrolment = { ...direction, page: () => <NewStudentPage /> };

readsInArabic('An enrolment sent without anything', {
  ...enrolment,
  open: async (user) => {
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findAllByRole('alert');
  },
});

readsInArabic('A pupil just enrolled', {
  ...enrolment,
  routes: {
    ...ARABIC_STUDENTS,
    '/api/students': () => LINA,
  },
  open: async (user) => {
    const [firstName, lastName] = screen.getAllByRole('textbox') as [HTMLElement, HTMLElement];
    await user.type(firstName, 'لينا');
    await user.type(lastName, 'بن علي');
    const [birth] = Array.from(document.querySelectorAll('input[type="date"]'));
    await user.type(birth as HTMLElement, '2019-03-08');
    const [sex, , , schoolClass, parent] = screen.getAllByRole('combobox');
    await user.selectOptions(sex as HTMLElement, 'F');
    await user.selectOptions(schoolClass as HTMLElement, 'c1');
    await user.click(parent as HTMLElement);
    await user.click(await screen.findByRole('option', { name: /فاطمة/ }));
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findByRole('status');
  },
});

readsInArabic('An enrolment, closed to the staff', { ...enrolment, role: 'STAFF' });

const line = (row: number, verdict: ImportedRow['verdict'], messages: string[]): ImportedRow => ({
  row,
  name: 'لينا بن علي',
  verdict,
  messages,
});
const report = (dryRun: boolean, rows: ImportedRow[]) => {
  const count = (verdict: string) => rows.filter((row) => row.verdict === verdict).length;
  return {
    dryRun,
    imported: dryRun ? 0 : count('new'),
    valid: count('new'),
    known: count('known'),
    errors: rows.filter((row) => row.verdict === 'error').map(({ row }) => ({ row, message: '' })),
    rows,
    ignoredColumns: ['الهاتف'],
  };
};
const importing = (rows: ImportedRow[]) => ({
  ...direction,
  page: () => <BulkImportPage />,
  routes: {
    '/api/students/bulk-import': (url: URL) =>
      report(url.searchParams.get('dryRun') === 'true', rows),
  },
});
const chooseFile = async (user: UserEvent) => {
  const [input] = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));
  await user.upload(input as HTMLInputElement, new File(['x'], 'ملف.csv', { type: 'text/csv' }));
};
const sendFile = async (user: UserEvent) => {
  await chooseFile(user);
  await screen.findByRole('table');
};

readsInArabic('A file of pupils, some lines to correct', {
  ...importing([line(2, 'new', []), line(3, 'known', []), line(4, 'error', ['قسم غير موجود'])]),
  open: sendFile,
});

readsInArabic('A file of pupils just imported', {
  ...importing([line(2, 'new', ['لا يوجد حساب وليّ بهذا العنوان'])]),
  open: async (user) => {
    await sendFile(user);
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findByRole('link');
  },
});

readsInArabic('A file of pupils who are all there already', {
  ...importing([line(2, 'known', [])]),
  open: sendFile,
});

readsInArabic('A file of pupils that lacks columns', {
  ...importing([]),
  routes: {
    '/api/students/bulk-import': () =>
      refuse(400, {
        code: 'IMPORT_COLUMNS_MISSING',
        message: 'Colonnes introuvables dans la première ligne du fichier : Sexe, Email parent.',
        columns: ['sex', 'parentEmail'],
      }),
  },
  open: async (user) => {
    await chooseFile(user);
    expect(await screen.findByRole('alert')).not.toBeEmptyDOMElement();
  },
});

readsInArabic('The import, closed to the teachers', { ...importing([]), role: 'TEACHER' });

readsInArabic('The enrolments of a school', { ...direction, page: () => <EnrollmentsPage /> });
