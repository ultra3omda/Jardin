import { screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import { aContract, aLeave, allOf, aPayslip, ofLeila } from '../../hr/__tests__/staff-file';
import OwnFilePage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const ISSUED = { status: 'ISSUED', issuedAt: '2026-11-30T16:00:00.000Z' } as const;

const file = {
  role: 'STAFF',
  routes: {
    '/api/hr/leaves': () => allOf(aLeave({ ...ofLeila, reason: 'زواج أختي' })),
    '/api/hr/leaves/balance': () => ({
      userId: 'leila',
      year: 2026,
      allowanceDays: 30,
      takenDays: 12,
      remainingDays: 18,
    }),
    '/api/hr/payslips': () => allOf(aPayslip({ ...ofLeila, ...ISSUED })),
    '/api/hr/contracts': () => allOf(aContract(ofLeila)),
  },
} as const;

const on = (tab: string) =>
  function page() {
    goTo(`/ar/mon-dossier?tab=${tab}`);
    return <OwnFilePage />;
  };

readsInArabic('The file of an employee, on their leave', { ...file, page: on('leaves') });
readsInArabic('The file of an employee, on their payslips', { ...file, page: on('payslips') });
readsInArabic('The file of an employee, on their contract', { ...file, page: on('contract') });
readsInArabic('The file of an employee, opened by the direction', {
  ...file,
  role: 'SCHOOL_ADMIN',
  page: on('leaves'),
});

afterEach(closeSchool);

it('says whose page it is with the words of a kindergarten, in every language', () => {
  const whose = { fr: 'animateurs', en: 'educators', es: 'educadores', ar: 'للمنشّطين' } as const;
  for (const [locale, word] of Object.entries(whose)) {
    signIn('SCHOOL_ADMIN');
    inSchoolOf('KINDERGARTEN');
    fakeSchoolApi({});
    renderScreen(<OwnFilePage />, locale as keyof typeof whose);

    expect(screen.getByText(new RegExp(word))).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/hr');
    closeSchool();
  }
});
