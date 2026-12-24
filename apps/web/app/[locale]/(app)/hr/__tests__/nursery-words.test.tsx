import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import { schoolTermsOf } from '@/lib/school/use-school-terms';
import OwnFilePage from '../../mon-dossier/page';
import HrPage from '../page';
import { allOf, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

/** The word of a nursery for those who teach. */
const EDUCATORS = schoolTermsOf('KINDERGARTEN').teachers.toLowerCase();

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  inSchoolOf('KINDERGARTEN');
  fakeSchoolRoutes({ ...peopleRoutes(), 'GET /api/hr/contracts': () => allOf() });
});
afterEach(closeSchool);

it.each([
  ['staff', `Les employés de l’établissement, hors ${EDUCATORS}.`],
  ['contracts', `Contrats de travail des ${EDUCATORS} et du personnel.`],
])('names the educators of a nursery on « %s »', async (tab, sentence) => {
  goTo(`/fr/hr?tab=${tab}`);
  render(<HrPage />, { wrapper: frenchTab() });

  expect(await screen.findByText(sentence)).toBeInTheDocument();
});

it('names them to the direction that opens the page of an employee', () => {
  goTo('/fr/mon-dossier');
  render(<OwnFilePage />, { wrapper: frenchTab() });

  expect(
    screen.getByText(new RegExp(`celle des ${EDUCATORS} et du personnel`)),
  ).toBeInTheDocument();
});
