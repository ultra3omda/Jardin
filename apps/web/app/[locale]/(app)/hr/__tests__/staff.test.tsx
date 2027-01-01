import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';
import { inMenu } from '@/lib/test-utils/row-menu';
import HrPage from '../page';
import { aContract, aLeave, allOf, AMINE } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const ACCOUNTS = '/api/users/staff';
const MONIA = anAccount('monia', 'Monia', { role: 'STAFF', ...closed });

function school(routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    [`GET ${ACCOUNTS}`]: ({ query }) =>
      allOf(...(query.get('includeInactive') === 'true' ? [MONIA, AMINE] : [AMINE])),
    'GET /api/hr/contracts': () => allOf(),
    'GET /api/hr/leaves': () => allOf(),
    [`PATCH ${ACCOUNTS}/amine`]: () => AMINE,
    [`PATCH ${ACCOUNTS}/monia`]: () => MONIA,
    ...routes,
  });
}

it('says that somebody has no address, rather than show the one an import had to invent', async () => {
  const sami = anAccount('sami', 'Sami', { role: 'STAFF', email: 'sami@ecole.invalid' });
  school({ [`GET ${ACCOUNTS}`]: () => allOf(sami) });
  await openStaff();

  const row = screen.getByRole('row', { name: /Sami/ });
  expect(row).toHaveTextContent("Pas d'adresse e-mail");
  expect(row).not.toHaveTextContent('invalid');
});

async function openStaff() {
  const user = userEvent.setup();
  goTo('/fr/hr');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

const inRow = (name: string, button: string) => inMenu(userEvent, button, name);
const inWindow = () => within(screen.getByRole('dialog'));
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('the accounts of the staff', () => {
  it('keep those who left at the end, with a way back', async () => {
    const sent = school();
    const user = await openStaff();

    const names = screen.getAllByRole('row').map((row) => row.textContent);
    expect(names[1]).toMatch(/Amine Gharbi/);
    expect(names[2]).toMatch(/Monia Gharbi.*Compte désactivé/);
    await user.click(screen.getByRole('button', { name: /^Réactiver : Monia/ }));

    await waitFor(() => expect(toasts()).toEqual(['Monia Gharbi peut se connecter de nouveau.']));
    expect(written(sent)).toEqual([['PATCH', `${ACCOUNTS}/monia`, { isActive: true }]]);
  });

  it('show the temporary password until it was written down', async () => {
    const tempPassword = crypto.randomUUID();
    school({ [`POST ${ACCOUNTS}`]: () => ({ ...anAccount('nour', 'Nour'), tempPassword }) });
    const user = await openStaff();

    await user.click(screen.getByRole('button', { name: 'Ajouter un employé' }));
    await user.type(inWindow().getByLabelText('Prénom'), 'Nour');
    await user.type(inWindow().getByLabelText('Nom'), 'Gharbi');
    await user.type(inWindow().getByLabelText('E-mail'), 'nour@ecole.test');
    await user.click(inWindow().getByRole('button', { name: 'Créer' }));

    expect(await inWindow().findByText(tempPassword)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(inWindow().getByText(tempPassword)).toBeInTheDocument();
    await user.click(inWindow().getByRole('button', { name: /ai noté/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can be corrected, the address included', async () => {
    const sent = school();
    const user = await openStaff();

    await user.click(await inRow('Amine', 'Modifier'));
    expect(inWindow().getByText(/elle en choisit un autre/)).toBeInTheDocument();
    await user.clear(inWindow().getByLabelText('E-mail'));
    await user.type(inWindow().getByLabelText('E-mail'), 'a.gharbi@ecole.test');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(toasts()).toEqual(['Employé enregistré.']));
    expect(written(sent)).toEqual([
      ['PATCH', `${ACCOUNTS}/amine`, { email: 'a.gharbi@ecole.test' }],
    ]);
  });

  it('can be corrected without an address, when an import had none to give', async () => {
    const sami = anAccount('sami', 'Sami', { role: 'STAFF', email: 'sami@ecole.invalid' });
    const sent = school({
      [`GET ${ACCOUNTS}`]: () => allOf(sami),
      [`PATCH ${ACCOUNTS}/sami`]: () => sami,
    });
    const user = await openStaff();

    await user.click(await inRow('Sami', 'Modifier'));
    expect(inWindow().getByLabelText('E-mail')).toHaveValue('');
    expect(inWindow().getByText(/pas encore d'adresse e-mail/)).toBeInTheDocument();
    await user.type(inWindow().getByLabelText('Nom'), ' Trabelsi');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(toasts()).toEqual(['Employé enregistré.']));
    expect(written(sent)).toEqual([['PATCH', `${ACCOUNTS}/sami`, { lastName: 'Gharbi Trabelsi' }]]);
  });

  it('keep what was typed when the address is taken, and say so in the window', async () => {
    school({ [`PATCH ${ACCOUNTS}/amine`]: () => refuseWith(409, 'EMAIL_ALREADY_USED') });
    const user = await openStaff();

    await user.click(await inRow('Amine', 'Modifier'));
    await user.clear(inWindow().getByLabelText('E-mail'));
    await user.type(inWindow().getByLabelText('E-mail'), 'rim@ecole.test');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(await inWindow().findByRole('alert')).toHaveTextContent(/déjà utilisée/);
    expect(inWindow().getByLabelText('E-mail')).toHaveValue('rim@ecole.test');
    expect(toasts()).toEqual([]);
  });
});

describe('closing the account of an employee', () => {
  const ofAmine = { userId: 'amine', employeeName: 'Amine Gharbi' };

  it('says first which contract stops and which request is withdrawn', async () => {
    const sent = school({
      'GET /api/hr/contracts': () => allOf(aContract(ofAmine)),
      'GET /api/hr/leaves': () => allOf(aLeave(ofAmine)),
    });
    const user = await openStaff();

    await user.click(await inRow('Amine', 'Désactiver'));
    const question = screen.getByRole('dialog', {
      name: "Désactiver le compte d'Amine Gharbi ?",
    });
    await waitFor(() => {
      expect(question).toHaveAccessibleDescription(
        /CDI commencé le 01\/09\/2026 s'arrête aujourd'hui/,
      );
      expect(question).toHaveAccessibleDescription(
        /congé du 04\/01\/2027 au 06\/01\/2027 est retirée/,
      );
    });
    expect(written(sent)).toEqual([]);
    // Asked about this person only, and only for what is still open.
    const asked = sent.filter(({ path }) => path.startsWith('/api/hr/'));
    expect(
      asked.map(({ path, query }) => [path, query.get('userId'), query.get('status')]),
    ).toEqual(
      expect.arrayContaining([
        ['/api/hr/contracts', 'amine', 'ACTIVE'],
        ['/api/hr/leaves', 'amine', 'PENDING'],
      ]),
    );

    await user.click(within(question).getByRole('button', { name: 'Désactiver' }));
    await waitFor(() => expect(toasts()).toEqual(["Le compte d'Amine Gharbi est désactivé."]));
    expect(written(sent)).toEqual([['PATCH', `${ACCOUNTS}/amine`, { isActive: false }]]);
  });

  it('says that a contract that has not started is deleted, and counts the others', async () => {
    const past = { startDate: '2025-09-01T00:00:00.000Z', endDate: '2026-06-30T00:00:00.000Z' };
    school({
      'GET /api/hr/contracts': () =>
        allOf(
          aContract(ofAmine),
          aContract({ ...ofAmine, id: 'c2', startDate: '2099-01-01T00:00:00.000Z' }),
          aContract({ ...ofAmine, id: 'c3', type: 'CDD', ...past }),
        ),
      'GET /api/hr/leaves': () => allOf(aLeave(ofAmine), aLeave({ ...ofAmine, id: 'l2' })),
    });
    const user = await openStaff();

    await user.click(await inRow('Amine', 'Désactiver'));

    await waitFor(() => {
      const question = screen.getByRole('dialog');
      expect(question).toHaveAccessibleDescription(/CDI prévu le 01\/01\/2099 est supprimé/);
      expect(question).toHaveAccessibleDescription(/2 demandes de congé en attente sont retirées/);
      expect(question).toHaveAccessibleDescription(/rendez-vous à venir seront annulés/);
      // Its term has come already: nothing happens to it.
      expect(question).not.toHaveAccessibleDescription(/CDD/);
    });
  });

  it('still says what it does when the file of the employee cannot be read', async () => {
    school({
      'GET /api/hr/contracts': () => refuseWith(503, 'SERVICE_UNAVAILABLE'),
      'GET /api/hr/leaves': () => refuseWith(503, 'SERVICE_UNAVAILABLE'),
    });
    const user = await openStaff();

    await user.click(await inRow('Amine', 'Désactiver'));

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      /Ses contrats en cours s'arrêtent aujourd'hui et ses demandes de congé en attente sont retirées/,
    );
  });
});

describe('an employee without access to Klasso', () => {
  const ZOHRA = anAccount('zohra', 'Zohra', {
    role: 'STAFF',
    email: 'zohra@sans-acces.invalid',
    hasAccess: false,
  });
  const withZohra = (routes: Routes = {}) =>
    school({
      [`GET ${ACCOUNTS}`]: () => allOf(AMINE, ZOHRA),
      [`PATCH ${ACCOUNTS}/zohra`]: () => ZOHRA,
      ...routes,
    });

  it('is added without an address, and has no password to write down', async () => {
    const sent = school({ [`POST ${ACCOUNTS}`]: () => ZOHRA });
    const user = await openStaff();

    await user.click(screen.getByRole('button', { name: 'Ajouter un employé' }));
    await user.type(inWindow().getByLabelText('Prénom'), 'Zohra');
    await user.type(inWindow().getByLabelText('Nom'), 'Gharbi');
    await user.type(inWindow().getByLabelText('E-mail'), 'not an address');
    await user.click(inWindow().getByRole('checkbox', { name: 'Donner accès à Klasso' }));
    expect(inWindow().queryByLabelText('E-mail')).toBeNull();
    expect(inWindow().getByRole('checkbox')).toHaveAccessibleDescription(
      /ne pourra pas se connecter et ne recevra aucun message/,
    );
    await user.click(inWindow().getByRole('button', { name: 'Créer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(toasts()).toEqual(['Employé enregistré.']);
    expect(written(sent)).toEqual([
      ['POST', ACCOUNTS, { firstName: 'Zohra', lastName: 'Gharbi', hasAccess: false }],
    ]);
  });

  it('is told apart in the list, and let in by an address', async () => {
    const sent = withZohra();
    const user = await openStaff();

    const row = screen.getByRole('row', { name: /Zohra/ });
    expect(row).toHaveTextContent('Sans accès');
    expect(row).not.toHaveTextContent('invalid');
    expect(screen.getByRole('row', { name: /Amine/ })).toHaveTextContent('Actif');
    await user.click(await inRow('Zohra', 'Modifier'));
    expect(inWindow().getByLabelText('E-mail')).toHaveAccessibleDescription(
      /n'a pas accès à Klasso/,
    );
    await user.type(inWindow().getByLabelText('E-mail'), 'zohra@ecole.test');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(toasts()).toEqual(['Employé enregistré.']));
    expect(written(sent)).toEqual([['PATCH', `${ACCOUNTS}/zohra`, { email: 'zohra@ecole.test' }]]);
  });

  it('leaves and comes back without a word about signing in', async () => {
    withZohra({ [`GET ${ACCOUNTS}`]: () => allOf({ ...ZOHRA, ...closed }, AMINE) });
    const user = await openStaff();
    await user.click(screen.getByRole('button', { name: /^Réactiver : Zohra/ }));
    await waitFor(() =>
      expect(toasts()).toEqual(['Zohra Gharbi fait de nouveau partie du personnel.']),
    );
    closeSchool();
    signIn('SCHOOL_ADMIN');

    withZohra();
    await openStaff();
    await user.click(await inRow('Zohra', 'Désactiver'));
    const question = screen.getByRole('dialog');
    expect(question).toHaveAccessibleDescription(/Ses fiches de paie restent dans la liste/);
    expect(question).not.toHaveAccessibleDescription(/se connecter|familles/);
  });
});
