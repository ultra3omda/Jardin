import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect } from 'vitest';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import type { ImportResult } from '@/lib/api/imports';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ImportsPage from '../page';

const LISTS = [
  { id: 'parents', label: 'الأولياء', maxRows: 2000 },
  { id: 'subjects', label: 'المواد', maxRows: 1000 },
];

const aReport = (overrides: Partial<ImportResult> = {}): ImportResult => ({
  entity: 'parents',
  dryRun: true,
  total: 4,
  valid: 4,
  toImport: 2,
  imported: 0,
  errors: [],
  notices: [{ row: 2, message: 'موجود من قبل' }],
  ignoredColumns: ['الهاتف'],
  skipped: [{ row: 3, message: 'له حساب من قبل' }],
  ...overrides,
});
/** Too short to be taken for words. */
const PASSWORD = '1a-2b';
const ACCOUNTS = [
  { email: '1@2.3', firstName: 'فاطمة', lastName: 'بن علي', tempPassword: PASSWORD },
];

const importing = (answer: (url: URL) => unknown) => ({
  role: 'SCHOOL_ADMIN' as const,
  page: () => <ImportsPage />,
  routes: { '/api/imports/entities': () => LISTS, '/api/imports/parents': answer },
});
const isTrial = (url: URL) => url.searchParams.get('dryRun') === 'true';

async function chooseFile(user: UserEvent) {
  const [input] = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));
  await user.upload(input as HTMLInputElement, new File(['x'], 'ملف.csv', { type: 'text/csv' }));
}
const sendFile = async (user: UserEvent) => {
  await chooseFile(user);
  await screen.findByRole('heading', { level: 2 });
};

readsInArabic('The lists that can be imported', { ...importing(() => aReport()) });

readsInArabic('A list some lines of which are to correct', {
  ...importing(() => aReport({ valid: 3, errors: [{ row: 5, message: 'اللقب: إجباري' }] })),
  open: sendFile,
});

readsInArabic('A list the school has already', {
  ...importing(() => aReport({ toImport: 0, notices: [], skipped: [] })),
  open: sendFile,
});

readsInArabic('People who have just been given an account', {
  ...importing((url) =>
    isTrial(url) ? aReport() : aReport({ dryRun: false, imported: 1, accounts: ACCOUNTS }),
  ),
  open: async (user) => {
    await sendFile(user);
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findByText(PASSWORD);
  },
});

readsInArabic('A file that is refused', {
  ...importing(() =>
    refuse(400, { code: 'EMPTY_FILE', message: 'لا يحتوي هذا الملف على أي سطر.' }),
  ),
  open: async (user) => {
    await chooseFile(user);
    expect(await screen.findByRole('alert')).not.toBeEmptyDOMElement();
  },
});
