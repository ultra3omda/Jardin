import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';

import NewOrganizationPage from '../new/page';
import { anOrganization, contractFile, STORAGE, uploadIssued } from './an-organization';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const SCHOOL: [label: RegExp, value: string][] = [
  [/Nom de l'école/, 'Les Jasmins'],
  [/Identifiant/, 'jasmins'],
  [/Prénom/, 'Lina'],
  [/^Nom(?! de l'école)/, 'Trabelsi'],
  [/Adresse e-mail/, 'lina@ecole.example'],
];

const created = () => ({
  organization: anOrganization({ inviteStatus: 'pending' }),
  invite: {
    id: 'i1',
    url: 'https://klasso.test/register?token=premier',
    expiresAt: '2026-12-30T08:00:00.000Z',
  },
  inviteEmailSent: true,
});

function openForm(routes: Routes = {}) {
  const sent = fakeSchoolRoutes({
    'POST /api/commercial/organizations': created,
    'POST /api/commercial/contracts/upload-url': uploadIssued,
    [`PUT ${STORAGE}`]: () => null,
    ...routes,
  });
  const user = userEvent.setup();
  render(<NewOrganizationPage />, { wrapper: frenchTab() });
  for (const [label, value] of SCHOOL) type(label, value);
  return { sent, user };
}

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => screen.getByRole('button', { name: "Créer l'organisation" });
const callsOf = (sent: SentRequest[]) => sent.map(({ method, path }) => `${method} ${path}`);

beforeEach(() => signIn('COMMERCIAL'));
afterEach(closeSchool);

describe('Registering a school that has signed', () => {
  it('needs no contract, and says that the director was invited', async () => {
    const { sent, user } = openForm();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

    await user.click(submit());

    await screen.findByRole('heading', { level: 1, name: "L'école « Les Jasmins » est créée" });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toEqual({
      name: 'Les Jasmins',
      slug: 'jasmins',
      type: 'PRIMARY_SCHOOL',
      adminFirstName: 'Lina',
      adminLastName: 'Trabelsi',
      adminEmail: 'lina@ecole.example',
    });
    expect(document.body).toHaveTextContent("L'invitation est partie à lina@ecole.example.");
    expect(screen.getByRole('link', { name: 'Voir mes organisations' })).toBeInTheDocument();
  });

  it('sends the contract first when there is one', async () => {
    const { sent, user } = openForm();
    await user.upload(screen.getByLabelText('Choisir le fichier'), contractFile());
    type('Date de signature', '2026-11-03');
    type('Début', '2027-01-01');

    await user.click(submit());

    await screen.findByRole('heading', { level: 1, name: "L'école « Les Jasmins » est créée" });
    expect(callsOf(sent)).toEqual([
      'POST /api/commercial/contracts/upload-url',
      `PUT ${STORAGE}`,
      'POST /api/commercial/organizations',
    ]);
    expect(sent[2]?.body).toMatchObject({
      contract: { fileKey: 'contracts/c1.pdf', signedAt: '2026-11-03', startDate: '2027-01-01' },
    });
  });

  it('does not drop a contract that was only half filled in', async () => {
    const { sent, user } = openForm();
    type('Date de signature', '2026-11-03');

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choisissez le fichier du contrat, ou videz cette partie : vous pourrez ajouter le contrat plus tard.',
    );
    expect(sent).toEqual([]);
  });

  it('says in words why the school was refused', async () => {
    const { sent, user } = openForm({
      'POST /api/commercial/organizations': () => refuseWith(409, 'SLUG_TAKEN'),
    });

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ce code est déjà utilisé par un autre établissement. Choisissez-en un autre.',
    );
    expect(sent).toHaveLength(1);
  });
});
