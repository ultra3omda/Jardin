import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { router } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { EmployeeFile } from '@/lib/api/legal-files';
import { useToastStore } from '@/lib/ui/use-toast';

import FilePage from '../employees/[userId]/page';
import HrPage from '../page';
import { aLegalFile, allOf, ofRim } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const FILE = '/api/hr/employee-files/salma';
type Routes = Parameters<typeof fakeSchoolRoutes>[0];

/** Keeps what it is sent, as the API does. */
function school(file: EmployeeFile, routes: Routes = {}): SentRequest[] {
  let kept = file;
  return fakeSchoolRoutes({
    [`GET ${FILE}`]: () => kept,
    [`PATCH ${FILE}`]: ({ body }) => (kept = { ...kept, missing: [], ...(body as object) }),
    ...routes,
  });
}

async function openFile() {
  const user = userEvent.setup();
  render(<FilePage params={{ userId: 'salma' }} />, { wrapper: frenchTab() });
  await screen.findByRole('heading', { level: 1, name: 'Salma Gharbi' });
  return user;
}

const field = (name: string) => screen.getByRole('textbox', { name: new RegExp(`^${name}`) });
const choice = (name: string) => screen.getByRole('combobox', { name: new RegExp(`^${name}`) });
const save = () => screen.getByRole('button', { name: 'Enregistrer le dossier' });
const written = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method === 'PATCH').map(({ body }) => body);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-04T09:00:00Z'), toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
});

describe('the legal files of the employees', () => {
  it('say who is complete, and what is missing from the others', async () => {
    fakeSchoolRoutes({
      'GET /api/hr/employee-files': () =>
        allOf(
          aLegalFile(),
          aLegalFile({ ...ofRim, jobTitle: null, missing: ['cnssNumber', 'jobTitle', 'rib'] }),
        ),
    });
    goTo('/fr/hr?tab=files');
    render(<HrPage />, { wrapper: frenchTab() });
    await screen.findByRole('table', { name: 'Dossiers légaux' });

    const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
    expect(rowOf('Salma')).toHaveTextContent('Enseignante');
    expect(within(rowOf('Salma')).getByText('Complet')).toHaveAttribute('data-status', 'positive');
    expect(rowOf('Rim')).toHaveTextContent('Rim Gharbi (compte désactivé)');
    expect(rowOf('Rim')).toHaveTextContent('Il manque : numéro CNSS, fonction, RIB.');
    await userEvent.click(rowOf('Salma'));
    expect(router.push).toHaveBeenCalledWith('/hr/employees/salma');
  });
});

describe('the legal file of one employee', () => {
  it('only sends what was changed, and says what is still missing', async () => {
    const sent = school(aLegalFile({ rib: null, category: null, missing: ['category', 'rib'] }));
    const user = await openFile();
    expect(screen.getByText('catégorie professionnelle, RIB')).toBeInTheDocument();
    expect(save()).toBeDisabled();

    await user.type(field('RIB'), '99 001 0000000000001 65');
    await user.selectOptions(choice('Chef de famille'), 'Oui');
    await user.clear(field('Enfants à charge'));
    await user.type(field('Enfants à charge'), '2');
    await user.clear(field('Adresse'));
    await user.click(save());

    await waitFor(() => expect(toasts()).toEqual(['Dossier enregistré.']));
    expect(written(sent)).toEqual([
      { rib: '99001000000000000165', isHeadOfFamily: true, dependentChildren: 2, address: null },
    ]);
    // It shows the number as it is kept.
    expect(field('RIB')).toHaveValue('99001000000000000165');
    expect(screen.queryByText('catégorie professionnelle, RIB')).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('explains a number that cannot be one, before it is sent', async () => {
    const sent = school(aLegalFile());
    const user = await openFile();

    await user.type(field('RIB'), '1');
    await user.type(field('Numéro CNSS'), '1');
    await user.clear(field('Enfants à charge'));
    await user.click(save());

    expect(await screen.findByText(/Ce RIB contient une erreur/)).toBeInTheDocument();
    expect(screen.getByText(/Un numéro CNSS a huit chiffres/)).toBeInTheDocument();
    expect(screen.getByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(written(sent)).toEqual([]);
  });

  it('keeps what was typed when it is refused, and says why', async () => {
    school(aLegalFile(), {
      [`PATCH ${FILE}`]: () => refuseWith(400, 'BIRTH_DATE_TO_COME'),
    });
    const user = await openFile();
    await user.type(field('Fonction'), ' principale');
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Le dossier n'est pas enregistré. Cette date de naissance n'est pas encore passée.",
    );
    expect(field('Fonction')).toHaveValue('Enseignante principale');
    expect(save()).toBeEnabled();
  });

  it('can be asked for again when it does not load', async () => {
    let isDown = true;
    school(aLegalFile(), {
      [`GET ${FILE}`]: () => (isDown ? refuseWith(503, 'DOWN') : aLegalFile()),
    });
    render(<FilePage params={{ userId: 'salma' }} />, { wrapper: frenchTab() });
    const retry = await screen.findByRole('button', { name: 'Réessayer' });

    isDown = false;
    await userEvent.click(retry);

    expect(await screen.findByRole('heading', { name: 'Salma Gharbi' })).toBeInTheDocument();
  });

  it('sends an employee to their own file', () => {
    signIn('TEACHER', 'salma');
    const sent = school(aLegalFile());
    render(<FilePage params={{ userId: 'salma' }} />, { wrapper: frenchTab() });

    expect(screen.getByRole('link', { name: 'Mon dossier' })).toHaveAttribute(
      'href',
      '/mon-dossier',
    );
    expect(sent).toEqual([]);
  });
});
