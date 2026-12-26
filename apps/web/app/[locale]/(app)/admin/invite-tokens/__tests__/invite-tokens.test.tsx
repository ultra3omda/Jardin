import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { InviteToken } from '@/lib/api/admin-invite-tokens';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';

import AdminInviteTokensPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const INVITES = '/api/admin/invite-tokens';

const anInvite = (overrides: Partial<InviteToken> = {}): InviteToken => ({
  id: 'i1',
  invitedEmail: 'lina@ecole.example',
  intendedRole: 'SCHOOL_ADMIN',
  createdAt: '2026-12-20T08:00:00.000Z',
  expiresAt: '2026-12-27T08:00:00.000Z',
  consumedAt: null,
  status: 'pending',
  tenantId: 'oliviers',
  organizationName: 'École des Oliviers',
  ...overrides,
});

function openPage(routes: Routes = {}) {
  const sent = fakeSchoolRoutes({
    [`GET ${INVITES}`]: () => [
      anInvite(),
      anInvite({ id: 'i2', invitedEmail: null, tenantId: null, organizationName: null }),
      anInvite({ id: 'i3', invitedEmail: 'sami@ecole.example', status: 'consumed' }),
    ],
    ...routes,
  });
  const user = userEvent.setup();
  render(<AdminInviteTokensPage />, { wrapper: frenchTab() });
  return { sent, user };
}

const rowOf = (name: RegExp) => screen.findByRole('row', { name });
const inDialog = () => within(screen.getByRole('dialog'));
const writesOf = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The invitations of the platform', () => {
  it('keep the hidden words of their buttons inside the frame that scrolls', async () => {
    openPage();

    // Out of the flow, they widen the whole page of a phone unless their frame is positioned.
    expect((await screen.findByRole('table')).parentElement).toHaveClass('relative');
  });

  it('name the school each one opens, or say that it is still to be created', async () => {
    openPage();

    const known = await rowOf(/lina@ecole/);
    expect(within(known).getByRole('link', { name: 'École des Oliviers' })).toHaveAttribute(
      'href',
      '/admin/tenants/oliviers',
    );
    expect(known).toHaveTextContent('En attente');
    expect(await rowOf(/Toute adresse/)).toHaveTextContent('École à créer');
    expect(await rowOf(/sami@ecole/)).toHaveTextContent('Utilisée');
  });

  it('say where each one stands with a shape and a word, never a colour alone', async () => {
    openPage({
      [`GET ${INVITES}`]: () => [
        anInvite(),
        anInvite({ id: 'i3', invitedEmail: 'sami@ecole.example', status: 'consumed' }),
        anInvite({ id: 'i5', invitedEmail: 'nour@ecole.example', status: 'expired' }),
      ],
    });

    const chipOf = async (row: RegExp, word: string) =>
      within(await rowOf(row))
        .getByText(word)
        .closest('[data-status]');
    expect(await chipOf(/lina@ecole/, 'En attente')).toHaveAttribute('data-status', 'info');
    expect(await chipOf(/sami@ecole/, 'Utilisée')).toHaveAttribute('data-status', 'positive');
    const expired = await chipOf(/nour@ecole/, 'Expirée');
    expect(expired).toHaveAttribute('data-status', 'neutral');
    expect(expired?.querySelector('svg')).not.toBeNull();
  });

  it('offer to send the first one where the list would be, and only there', async () => {
    const { user } = openPage({ [`GET ${INVITES}`]: () => [] });

    const nothing = await screen.findByRole('status', { name: 'Aucune invitation' });
    expect(screen.getAllByRole('button', { name: 'Inviter à créer une école' })).toHaveLength(1);
    await user.click(within(nothing).getByRole('button', { name: 'Inviter à créer une école' }));

    expect(screen.getByRole('dialog', { name: 'Inviter à créer une école' })).toBeInTheDocument();
  });

  it('are not said to be missing when they could not be read', async () => {
    openPage({ [`GET ${INVITES}`]: () => refuseWith(503, 'DOWN') });

    expect(await screen.findByRole('button', { name: /Réessayer/ })).toBeInTheDocument();
    expect(screen.queryByText('Aucune invitation')).not.toBeInTheDocument();
  });

  it('are revoked after a question, and a refusal is told', async () => {
    const { sent, user } = openPage({
      [`DELETE ${INVITES}/i1`]: () => refuseWith(400, 'INVITE_TOKEN_ALREADY_CONSUMED'),
    });

    await user.click(within(await rowOf(/lina@ecole/)).getByRole('button', { name: /^Révoquer/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('lina@ecole.example');
    expect(writesOf(sent)).toEqual([]);
    await user.click(inDialog().getByRole('button', { name: 'Révoquer' }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
        'Cette invitation a déjà été utilisée : elle ne peut plus être révoquée.',
      ]),
    );
    expect(writesOf(sent)).toEqual([`DELETE ${INVITES}/i1`]);
  });

  it('are named in the question, or said to be open to anybody', async () => {
    const { user } = openPage();

    await user.click(
      within(await rowOf(/Toute adresse/)).getByRole('button', {
        name: 'Révoquer : Toute adresse',
      }),
    );
    expect(screen.getByRole('dialog', { name: 'Révoquer cette invitation ?' })).toHaveTextContent(
      'Ce lien, valable pour toute adresse, ne fonctionnera plus.',
    );
    await user.click(inDialog().getByRole('button', { name: 'Annuler' }));

    const known = await rowOf(/lina@ecole/);
    await user.click(within(known).getByRole('button', { name: 'Révoquer : lina@ecole.example' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Le lien envoyé à lina@ecole.example ne fonctionnera plus.',
    );
  });

  it('can be sent while there is none yet', async () => {
    const { user } = openPage({ [`GET ${INVITES}`]: () => [] });
    await screen.findByText('Aucune invitation');

    await user.click(screen.getByRole('button', { name: 'Inviter à créer une école' }));

    expect(inDialog().getByLabelText(/Adresse e-mail/)).toBeInTheDocument();
  });

  it('keep a link that is shown once when the list cannot be read again', async () => {
    let reads = 0;
    const { user } = openPage({
      [`GET ${INVITES}`]: () => {
        reads += 1;
        return reads === 1 ? [anInvite()] : refuseWith(503, 'DOWN');
      },
      [`POST ${INVITES}`]: () => ({ ...anInvite(), url: 'https://klasso.test/register?token=t' }),
    });
    await rowOf(/lina@ecole/);

    await user.click(screen.getByRole('button', { name: 'Inviter à créer une école' }));
    await user.type(inDialog().getByLabelText(/Adresse e-mail/), 'nour@ecole.example');
    await user.click(inDialog().getByRole('button', { name: "Créer l'invitation" }));
    await waitFor(() => expect(reads).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(inDialog().getByLabelText("Lien d'invitation")).toHaveValue(
      'https://klasso.test/register?token=t',
    );
  });

  it('let somebody create their own school, with a link shown once', async () => {
    const { sent, user } = openPage({
      [`POST ${INVITES}`]: () => ({
        id: 'i4',
        token: 't',
        url: 'https://klasso.test/register?token=t',
        invitedEmail: 'nour@ecole.example',
        intendedRole: 'SCHOOL_ADMIN',
        expiresAt: '2026-12-30T08:00:00.000Z',
      }),
    });
    await rowOf(/lina@ecole/);

    await user.click(screen.getByRole('button', { name: 'Inviter à créer une école' }));
    // The other people of a school choose a password with the link they receive.
    expect(inDialog().queryByLabelText(/Rôle/)).not.toBeInTheDocument();
    await user.type(inDialog().getByLabelText(/Adresse e-mail/), 'nour@ecole.example');
    await user.click(inDialog().getByRole('button', { name: "Créer l'invitation" }));

    const answer = await screen.findByRole('dialog', { name: 'Invitation créée' });
    expect(answer).toHaveTextContent(
      "Transmettez ce lien à nour@ecole.example : aucun e-mail n'est envoyé, et il ne sera plus affiché.",
    );
    expect(inDialog().getByLabelText("Lien d'invitation")).toHaveValue(
      'https://klasso.test/register?token=t',
    );
    expect(answer).toHaveTextContent("Valable jusqu'au 30/12/2026.");
    expect(sent.find(({ method }) => method === 'POST')?.body).toEqual({
      invitedEmail: 'nour@ecole.example',
      expiresInDays: 7,
    });
  });
});
