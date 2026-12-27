import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { OrganizationSummary } from '@/lib/api/commercial';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';

import CommercialPage from '../page';
import { anOrganization, contractFile, STORAGE, uploadIssued } from './an-organization';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const LIST = '/api/commercial/organizations';
const JASMINS = `${LIST}/jasmins`;

async function openPage(organizations: OrganizationSummary[], routes: Routes = {}) {
  const sent = fakeSchoolRoutes({ [`GET ${LIST}`]: () => organizations, ...routes });
  const user = userEvent.setup();
  render(<CommercialPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return { sent, user };
}

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const inRow = (name: string) => within(rowOf(name));
const inDialog = () => within(screen.getByRole('dialog'));
const writesOf = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`);

beforeEach(() => signIn('COMMERCIAL'));
afterEach(closeSchool);

describe('The schools of an agent', () => {
  it('invites again the director who has not answered, at a corrected address', async () => {
    const { sent, user } = await openPage(
      [anOrganization(), anOrganization({ id: 'b', name: 'Beta', inviteStatus: 'consumed' })],
      {
        [`POST ${JASMINS}/resend-invite`]: ({ body }) => ({
          id: 'i2',
          url: 'https://klasso.test/register?token=nouveau',
          expiresAt: '2026-12-30T08:00:00.000Z',
          invitedEmail: (body as { email: string }).email,
          emailSent: true,
        }),
      },
    );
    expect(rowOf('Jasmins')).toHaveTextContent('Invitation expirée');
    expect(rowOf('Beta')).toHaveTextContent('Direction active');
    expect(inRow('Beta').queryByRole('button', { name: /invitation/ })).not.toBeInTheDocument();

    await user.click(inRow('Jasmins').getByRole('button', { name: /^Renvoyer l'invitation/ }));
    const address = inDialog().getByLabelText(/Adresse e-mail/);
    expect(address).toHaveValue('lina@ecole.example');
    fireEvent.change(address, { target: { value: 'lina@corrigee.example' } });
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));

    expect(await screen.findByRole('dialog', { name: 'Invitation envoyée' })).toHaveTextContent(
      'lina@corrigee.example',
    );
    await waitFor(() => expect(sent.filter(({ path }) => path === LIST)).toHaveLength(2));
  });

  it('keeps the news of an invitation when the list cannot be read again', async () => {
    let reads = 0;
    const { user } = await openPage([], {
      [`GET ${LIST}`]: () => {
        reads += 1;
        return reads === 1 ? [anOrganization()] : refuseWith(503, 'DOWN');
      },
      [`POST ${JASMINS}/resend-invite`]: () => ({
        id: 'i2',
        url: 'https://klasso.test/register?token=nouveau',
        expiresAt: '2026-12-30T08:00:00.000Z',
        invitedEmail: 'lina@ecole.example',
        emailSent: true,
      }),
    });

    await user.click(inRow('Jasmins').getByRole('button', { name: /^Renvoyer l'invitation/ }));
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));
    await waitFor(() => expect(reads).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.getByRole('dialog', { name: 'Invitation envoyée' })).toBeInTheDocument();
  });

  it('needs no invitation once it is set up, whatever became of the last one', async () => {
    await openPage([
      anOrganization({ status: 'ACTIVE', onboardingCompleted: true }),
      anOrganization({ id: 'b', name: 'Beta', onboardingCompleted: true, inviteStatus: null }),
    ]);

    for (const name of ['Jasmins', 'Beta']) {
      expect(rowOf(name)).toHaveTextContent('Direction active');
      expect(inRow(name).queryByRole('button', { name: /invitation/ })).not.toBeInTheDocument();
    }
  });

  it('says in a word where each school stands, with the shape of what it means', async () => {
    await openPage([
      anOrganization(),
      anOrganization({ id: 'b', name: 'Beta', status: 'ACTIVE', onboardingCompleted: true }),
      anOrganization({ id: 'c', name: 'Gamma', status: 'SUSPENDED' }),
    ]);

    const chipIn = (school: string, word: string) =>
      inRow(school).getByText(word).closest('[data-status]');
    expect(chipIn('Jasmins', 'Pas encore ouverte')).toHaveAttribute('data-status', 'info');
    expect(chipIn('Beta', 'Ouverte')).toHaveAttribute('data-status', 'positive');
    const suspended = chipIn('Gamma', 'Suspendue');
    expect(suspended).toHaveAttribute('data-status', 'negative');
    expect(suspended?.querySelector('svg')).not.toBeNull();
  });

  it('keeps the hidden words of its buttons inside the frame that scrolls', async () => {
    await openPage([anOrganization()]);

    // Out of the flow, they widen the whole page of a phone unless their frame is positioned.
    expect(screen.getByRole('table').parentElement).toHaveClass('relative');
  });

  it('receives the contract signed after the school was registered', async () => {
    const { sent, user } = await openPage([anOrganization()], {
      'POST /api/commercial/contracts/upload-url': uploadIssued,
      [`PUT ${STORAGE}`]: () => null,
      [`POST ${JASMINS}/contract`]: () => ({ id: 'c1' }),
    });

    await user.click(inRow('Jasmins').getByRole('button', { name: /^Ajouter un contrat/ }));
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer le contrat' }));
    expect(inDialog().getByRole('alert')).toHaveTextContent('Choisissez le fichier du contrat.');
    expect(writesOf(sent)).toEqual([]);

    await user.upload(inDialog().getByLabelText('Choisir le fichier'), contractFile());
    fireEvent.change(inDialog().getByLabelText('Date de signature'), {
      target: { value: '2026-11-03' },
    });
    fireEvent.change(inDialog().getByLabelText('Début'), { target: { value: '2027-01-01' } });
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer le contrat' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(writesOf(sent)).toEqual([
      'POST /api/commercial/contracts/upload-url',
      `PUT ${STORAGE}`,
      `POST ${JASMINS}/contract`,
    ]);
    expect(sent.find(({ path }) => path === `${JASMINS}/contract`)?.body).toEqual({
      fileKey: 'contracts/c1.pdf',
      fileName: 'contrat.pdf',
      signedAt: '2026-11-03',
      startDate: '2027-01-01',
    });
    await waitFor(() => expect(sent.filter(({ path }) => path === LIST)).toHaveLength(2));
  });

  it('opens the last contract, and keeps the form when the next one is refused', async () => {
    const { user } = await openPage([anOrganization({ contractsCount: 1 })], {
      [`GET ${JASMINS}/contract`]: () => ({
        url: 'https://storage.test/signed',
        fileName: 'contrat-2026.pdf',
      }),
      'POST /api/commercial/contracts/upload-url': () => refuseWith(503, 'R2_NOT_CONFIGURED'),
    });

    await user.click(inRow('Jasmins').getByRole('button', { name: /^Contrats/ }));
    expect(await inDialog().findByRole('link', { name: /contrat-2026\.pdf/ })).toHaveAttribute(
      'href',
      'https://storage.test/signed',
    );

    const shown = vi.spyOn(Element.prototype, 'scrollIntoView');
    await user.upload(inDialog().getByLabelText('Choisir le fichier'), contractFile('avenant.pdf'));
    for (const label of ['Date de signature', 'Début']) {
      fireEvent.change(inDialog().getByLabelText(label), { target: { value: '2026-11-03' } });
    }
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer le contrat' }));

    const refusal = await inDialog().findByRole('alert');
    expect(refusal).toHaveTextContent("L'envoi de fichiers n'est pas disponible pour le moment.");
    expect(shown.mock.contexts).toEqual([refusal]);
    expect(screen.getByRole('dialog')).toHaveTextContent('avenant.pdf');
  });
});

describe('An agent who has no school yet', () => {
  it('is shown the picture of a first school, and the button that registers one', async () => {
    fakeSchoolRoutes({ [`GET ${LIST}`]: () => [] });
    render(<CommercialPage />, { wrapper: frenchTab() });

    const nothing = await screen.findByRole('status', { name: 'Aucune organisation' });
    expect(nothing).toHaveTextContent('Les écoles que vous inscrivez apparaîtront ici.');
    expect(nothing.querySelector('img')?.getAttribute('src')).toContain('premiere-ecole');
    expect(within(nothing).getByRole('link', { name: 'Nouvelle organisation' })).toHaveAttribute(
      'href',
      '/commercial/new',
    );
    // One filled button on the screen.
    expect(screen.getAllByRole('link', { name: 'Nouvelle organisation' })).toHaveLength(1);
  });
});
