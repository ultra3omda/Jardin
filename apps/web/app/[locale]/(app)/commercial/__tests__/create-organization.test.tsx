import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const NAME = "Nom de l'établissement";
const CODE = "Code de l'établissement";

const SCHOOL: [label: string, value: string][] = [
  [NAME, 'Les Jasmins'],
  [CODE, 'jasmins'],
  ['Prénom', 'Lina'],
  ['Nom', 'Trabelsi'],
  ['E-mail', 'lina@ecole.example'],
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

const type = (label: string, value: string) =>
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

  it('says how heavy a contract may be, and creates the school without it', async () => {
    const { sent, user } = openForm({
      'POST /api/commercial/contracts/upload-url': () =>
        refuseWith(413, 'UPLOAD_TOO_LARGE', { megabytes: 20 }),
    });
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView');
    await user.upload(screen.getByLabelText('Choisir le fichier'), contractFile());
    type('Date de signature', '2026-11-03');
    type('Début', '2027-01-01');
    await user.click(submit());
    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent('Ce fichier dépasse 20 Mo. Choisissez-en un plus léger.');
    // Pressed from the bar, which stays in sight: the end of the form may not be.
    expect(shown.mock.contexts).toEqual([refusal]);
    expect(screen.getByLabelText(NAME)).toHaveValue('Les Jasmins');

    await user.click(screen.getByRole('button', { name: 'Retirer' }));
    type('Date de signature', '');
    type('Début', '');
    await user.click(submit());

    await screen.findByRole('heading', { level: 1, name: "L'école « Les Jasmins » est créée" });
    expect(callsOf(sent)).toEqual([
      'POST /api/commercial/contracts/upload-url',
      'POST /api/commercial/organizations',
    ]);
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

  it.each([
    ['SLUG_TAKEN', 'Ce code est déjà utilisé par un autre établissement. Choisissez-en un autre.'],
    ['SLUG_RESERVED', 'Ce code est réservé à Klasso. Choisissez-en un autre.'],
  ])('says under the code why it was refused (%s)', async (reason, sentence) => {
    const { sent, user } = openForm({
      'POST /api/commercial/organizations': () => refuseWith(409, reason),
    });

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(screen.getByLabelText(CODE)).toHaveAccessibleDescription(
      expect.stringContaining(sentence),
    );
    expect(screen.getByLabelText(CODE)).toHaveFocus();
    expect(sent).toHaveLength(1);
  });

  it('says in words why the school was refused', async () => {
    const { user } = openForm({
      'POST /api/commercial/organizations': () => refuseWith(409, 'INVITED_ADDRESS_HAS_ACCOUNT'),
    });

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Cette adresse a déjà un compte dans cet établissement/,
    );
    expect(screen.getByLabelText(NAME)).toHaveValue('Les Jasmins');
  });

  it('proposes a code made from the name, until somebody writes their own', () => {
    fakeSchoolRoutes({});
    render(<NewOrganizationPage />, { wrapper: frenchTab() });

    type(NAME, 'École du Sacré-Cœur');
    expect(screen.getByLabelText(CODE)).toHaveValue('ecole-du-sacre-coeur');

    type(CODE, 'sacre-coeur');
    type(NAME, 'École privée du Sacré-Cœur');
    expect(screen.getByLabelText(CODE)).toHaveValue('sacre-coeur');
  });

  it('says what is missing, field by field', async () => {
    const sent = fakeSchoolRoutes({});
    render(<NewOrganizationPage />, { wrapper: frenchTab() });

    // Without the check of the browser, which speaks a language of its own.
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(SCHOOL.length));
    for (const [label] of SCHOOL) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(
        expect.stringContaining('Ce champ est obligatoire.'),
      );
    }
    expect(sent).toEqual([]);
  });
});
