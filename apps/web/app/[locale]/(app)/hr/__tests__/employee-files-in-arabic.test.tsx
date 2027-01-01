import { screen, within } from '@testing-library/react';
import { vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import OwnFilePage from '../../mon-dossier/page';
import FilePage from '../employees/[userId]/page';
import HrPage from '../page';
import { aLegalFile, allOf, ofLeila, ofSami } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const WORDS = { jobTitle: 'معلّمة', category: 'الصنف 5', address: 'صفاقس' };
const EMPTY = aLegalFile({
  ...ofSami,
  idCardNumber: null,
  cnssNumber: null,
  hireDate: null,
  jobTitle: null,
  category: null,
  address: null,
  paymentMode: null,
  rib: null,
  missing: ['idCardNumber', 'cnssNumber', 'hireDate', 'jobTitle', 'category', 'paymentMode', 'rib'],
});

readsInArabic('The legal files', {
  role: 'SCHOOL_ADMIN',
  routes: { '/api/hr/employee-files': () => allOf(aLegalFile({ ...ofLeila, ...WORDS }), EMPTY) },
  page: () => {
    goTo('/ar/hr?tab=files');
    return <HrPage />;
  },
});

const oneFile = {
  role: 'SCHOOL_ADMIN',
  routes: { '/api/hr/employee-files/sami': () => EMPTY },
  page: () => <FilePage params={{ userId: 'sami' }} />,
} as const;

readsInArabic('A legal file with nothing in it', oneFile);

readsInArabic('A legal file with numbers that cannot be', {
  ...oneFile,
  open: async (user) => {
    const form = within((await screen.findAllByRole('textbox'))[0]!.closest('form')!);
    const fields = form.getAllByRole('textbox');
    // The identity card, the social security and the bank account.
    for (const field of [fields[0]!, fields[1]!, fields.at(-1)!]) await user.type(field, '1');
    await user.click(form.getByRole('button'));
    // Read in French as well, as a kindergarten.
    return form.findAllByText(/خطأ|erreur/);
  },
});

readsInArabic('A legal file that is not saved', {
  ...oneFile,
  routes: {
    '/api/hr/employee-files/sami': (_url, init) =>
      init?.method === 'PATCH' ? refuse(400, { code: 'BIRTH_DATE_TO_COME' }) : EMPTY,
  },
  open: async (user) => {
    const form = within((await screen.findAllByRole('combobox'))[0]!.closest('form')!);
    await user.selectOptions(form.getAllByRole('combobox')[0]!, 'yes');
    await user.click(form.getByRole('button'));
    return form.findByRole('alert');
  },
});

readsInArabic('One’s own legal file', {
  role: 'TEACHER',
  routes: {
    '/api/hr/employee-files/u1': () => aLegalFile({ ...ofLeila, ...WORDS, familyProofsOn: null }),
  },
  page: () => {
    goTo('/ar/mon-dossier?tab=file');
    return <OwnFilePage />;
  },
});
