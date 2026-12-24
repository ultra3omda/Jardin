import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';

import CommercialAgentsPage from '../agents/page';
import { anAgent } from './an-organization';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const AGENTS = '/api/commercial/agents';
const LONG_ENOUGH = 'x'.repeat(12);

async function openPage(routes: Routes = {}) {
  let agents = [anAgent('rim', 'Rim', false), anAgent('sami', 'Sami')];
  const change =
    (id: string) =>
    ({ body }: SentRequest) => {
      agents = agents.map((agent) => (agent.id === id ? { ...agent, ...(body as object) } : agent));
      return agents.find((agent) => agent.id === id);
    };
  const sent = fakeSchoolRoutes({
    [`GET ${AGENTS}`]: ({ query }) =>
      agents.filter(({ isActive }) => isActive || query.get('includeInactive') === 'true'),
    [`PATCH ${AGENTS}/sami`]: change('sami'),
    [`PATCH ${AGENTS}/rim`]: change('rim'),
    ...routes,
  });
  const user = userEvent.setup();
  render(<CommercialAgentsPage />, { wrapper: frenchTab() });
  await screen.findAllByRole('listitem');
  return { sent, user };
}

const names = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const writesOf = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The sales agents', () => {
  it('closes the account of one who leaves, after asking', async () => {
    const { sent, user } = await openPage();

    await user.click(screen.getByRole('button', { name: 'Désactiver Sami Gharbi' }));
    const dialog = screen.getByRole('dialog', { name: /Sami Gharbi/ });
    expect(dialog).toHaveTextContent(/déconnect/);
    expect(writesOf(sent)).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(writesOf(sent)).toEqual([['PATCH', `${AGENTS}/sami`, { isActive: false }]]);
    expect(
      await screen.findByRole('button', { name: 'Réactiver : Sami Gharbi' }),
    ).toBeInTheDocument();
  });

  it('keeps those who left at the end of the list, and lets them back in', async () => {
    const { sent, user } = await openPage();

    expect(names()).toEqual([
      expect.stringContaining('Sami'),
      expect.stringMatching(/Rim.*Compte désactivé/),
    ]);
    await user.click(screen.getByRole('button', { name: 'Réactiver : Rim Gharbi' }));

    await screen.findByRole('button', { name: 'Désactiver Rim Gharbi' });
    expect(writesOf(sent)).toEqual([['PATCH', `${AGENTS}/rim`, { isActive: true }]]);
  });

  it('says why the account could not be closed', async () => {
    const { user } = await openPage({
      [`PATCH ${AGENTS}/sami`]: () => refuseWith(404, 'ACCOUNT_NOT_FOUND', 'Compte introuvable.'),
    });

    await user.click(screen.getByRole('button', { name: 'Désactiver Sami Gharbi' }));
    await user.click(screen.getByRole('button', { name: 'Désactiver' }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
        'Compte introuvable.',
      ]),
    );
  });

  it('says how the account was closed, as for the other accounts', async () => {
    const { user } = await openPage();

    await user.click(screen.getByRole('button', { name: 'Désactiver Sami Gharbi' }));
    await user.click(screen.getByRole('button', { name: 'Désactiver' }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
        'Le compte de Sami Gharbi est désactivé.',
      ]),
    );
  });

  it('asks for a password as long as the server does', async () => {
    const { sent, user } = await openPage();
    fireEvent.change(screen.getByLabelText('Mot de passe temporaire'), {
      target: { value: LONG_ENOUGH.slice(1) },
    });

    await user.click(screen.getByRole('button', { name: 'Créer le commercial' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Mot de passe temporaire')).toHaveAccessibleDescription(
        expect.stringContaining('Écrivez au moins 12 caractères.'),
      ),
    );
    expect(writesOf(sent)).toEqual([]);
  });

  it('says in words why a new one was refused', async () => {
    const { user } = await openPage({
      [`POST ${AGENTS}`]: () => refuseWith(409, 'ACCOUNT_DEACTIVATED'),
    });
    for (const [label, value] of [
      ['Prénom', 'Rim'],
      ['Nom', 'Gharbi'],
      ['E-mail', 'rim@agents.example'],
      ['Mot de passe temporaire', LONG_ENOUGH],
    ] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }

    await user.click(screen.getByRole('button', { name: 'Créer le commercial' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Un compte désactivé utilise déjà/);
    expect(screen.getByLabelText('Prénom')).toHaveValue('Rim');
  });
});
