import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CreateTenantResponse } from '@/lib/api/admin-tenants';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';

import NewTenantPage from '../new/page';
import { aSchool } from './a-school';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const INVITE = {
  id: 'i1',
  url: 'https://klasso.test/register?token=premier',
  expiresAt: '2026-12-30T08:00:00.000Z',
};
const created = (overrides: Partial<CreateTenantResponse> = {}): CreateTenantResponse => ({
  tenant: aSchool(),
  invite: INVITE,
  inviteEmailSent: true,
  domainStatus: 'NONE',
  ...overrides,
});

const NAME = "Nom de l'établissement";
const CODE = "Code de l'établissement";

const TYPED: [label: string, value: string][] = [
  [NAME, 'École des Oliviers'],
  [CODE, 'oliviers'],
  ['Prénom', 'Lina'],
  ['Nom', 'Trabelsi'],
  ['E-mail', 'lina@ecole.example'],
];

async function createSchool(answer: () => unknown, emailIt = true) {
  const sent = fakeSchoolRoutes({ 'POST /api/admin/tenants': answer });
  const user = userEvent.setup();
  render(<NewTenantPage />, { wrapper: frenchTab() });
  for (const [label, value] of TYPED) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  if (!emailIt) await user.click(screen.getByRole('checkbox', { name: /Envoyer l'invitation/ }));
  await user.click(screen.getByRole('button', { name: "Créer l'école" }));
  return { sent, user };
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('Creating a school', () => {
  it('sends what was typed, then says that the director was invited', async () => {
    const { sent, user } = await createSchool(() => created());

    await title("L'école « École des Oliviers » est créée");
    expect(document.activeElement).toHaveAttribute('tabindex', '-1');
    expect(sent[0]?.body).toMatchObject({
      name: 'École des Oliviers',
      slug: 'oliviers',
      adminFirstName: 'Lina',
      adminLastName: 'Trabelsi',
      adminEmail: 'lina@ecole.example',
      sendInviteEmail: true,
    });
    expect(document.body).toHaveTextContent("L'invitation est partie à lina@ecole.example.");
    expect(screen.getByLabelText("Lien d'invitation du directeur")).toHaveValue(INVITE.url);
    expect(document.body).toHaveTextContent('oliviers');
    expect(document.body).not.toHaveTextContent(/[✅✓⚠↗]|copie |Suis |preview/);
    expect(screen.getByRole('link', { name: "Voir la fiche de l'école" })).toHaveAttribute(
      'href',
      '/admin/tenants/oliviers',
    );

    await user.click(screen.getByRole('button', { name: 'Créer une autre école' }));
    expect(await title('Nouvelle école')).toBeInTheDocument();
    expect(screen.getByLabelText(NAME)).toHaveValue('');
  });

  it('asks to pass the link on when the e-mail did not leave', async () => {
    await createSchool(() => created({ inviteEmailSent: false }));

    await title("L'école « École des Oliviers » est créée");
    expect(document.body).toHaveTextContent(
      "L'e-mail d'invitation n'est pas parti. Transmettez vous-même ce lien à lina@ecole.example.",
    );
  });

  it('does not call it a failure when no e-mail was wanted', async () => {
    await createSchool(() => created({ inviteEmailSent: false }), false);

    await title("L'école « École des Oliviers » est créée");
    expect(document.body).toHaveTextContent(
      "Transmettez ce lien à lina@ecole.example : aucun e-mail n'a été envoyé.",
    );
  });

  it('says when the invitation will leave, for a school with its own address', async () => {
    await createSchool(() =>
      created({
        invite: null,
        inviteEmailSent: false,
        domainStatus: 'PROVISIONING',
        tenant: aSchool({ customDomain: 'oliviers.klasso.test', domainStatus: 'PROVISIONING' }),
      }),
    );

    await title("L'école « École des Oliviers » est créée");
    expect(document.body).toHaveTextContent(
      "L'adresse oliviers.klasso.test est en cours de création. L'invitation partira à lina@ecole.example dès qu'elle fonctionnera.",
    );
  });

  it('says under the code that it is taken, and keeps what was typed', async () => {
    await createSchool(() => refuseWith(409, 'SLUG_TAKEN', 'Le slug "oliviers" est déjà utilisé.'));

    const sentence = 'Ce code est déjà utilisé par un autre établissement. Choisissez-en un autre.';
    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(screen.getByLabelText(CODE)).toHaveAccessibleDescription(
      expect.stringContaining(sentence),
    );
    expect(screen.getByLabelText(CODE)).toHaveFocus();
    expect(screen.getByLabelText(NAME)).toHaveValue('École des Oliviers');
  });

  it('says how to write a colour that it cannot read, and asks nothing of the API', async () => {
    const sent = fakeSchoolRoutes({});
    render(<NewTenantPage />, { wrapper: frenchTab() });
    const colour = screen.getByLabelText('Couleur principale (facultatif)');
    fireEvent.change(colour, { target: { value: 'vert' } });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() =>
      expect(colour).toHaveAccessibleDescription(
        expect.stringContaining('Écrivez la couleur sous la forme #1A2B3C.'),
      ),
    );
    expect(sent).toEqual([]);
  });

  it('names each language in its own language', async () => {
    fakeSchoolRoutes({});
    render(<NewTenantPage />, { wrapper: frenchTab() });

    const languages = within(screen.getByLabelText('Langue par défaut')).getAllByRole('option');
    expect(languages.map((option) => [option.lang, option.textContent])).toEqual([
      ['fr', 'Français'],
      ['ar', 'العربية'],
      ['en', 'English'],
      ['es', 'Español'],
    ]);
  });

  it('says at the end of the form what is not about one field', async () => {
    await createSchool(() => refuseWith(503, 'DATABASE_UNAVAILABLE'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/momentanément indisponible/);
    expect(screen.getByLabelText(CODE)).not.toHaveAccessibleDescription(/indisponible/);
  });
});
