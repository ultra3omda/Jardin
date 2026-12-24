import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantSummary } from '@/lib/api/admin-tenants';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';

import { TenantDetail } from '../[id]/tenant-detail';
import { aSchool, anInvite } from './a-school';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const SCHOOL = '/api/admin/tenants/oliviers';

async function openPage(school: Partial<TenantSummary> = {}, routes: Routes = {}) {
  const sent = fakeSchoolRoutes({ [`GET ${SCHOOL}`]: () => aSchool(school), ...routes });
  const user = userEvent.setup();
  render(<TenantDetail id="oliviers" />, { wrapper: frenchTab() });
  await screen.findByRole('heading', { level: 1, name: 'École des Oliviers' });
  return { sent, user };
}

const direction = () => screen.getByRole('region', { name: 'Direction' });
const button = (name: string) => screen.getByRole('button', { name });
const inDialog = () => within(screen.getByRole('dialog'));
const writesOf = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method !== 'GET').map(({ path, body }) => [path, body]);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('A school whose director has not answered', () => {
  it('sends the invitation again to a corrected address', async () => {
    const { sent, user } = await openPage(
      {},
      { [`POST ${SCHOOL}/resend-invite`]: () => anInvite('lina@corrigee.example') },
    );
    expect(direction()).toHaveTextContent('Invitation en attente');
    expect(direction()).toHaveTextContent('lina@ecole.example');

    await user.click(button("Renvoyer l'invitation"));
    const address = inDialog().getByLabelText(/Adresse e-mail/);
    expect(address).toHaveValue('lina@ecole.example');
    await user.clear(address);
    await user.type(address, 'lina@corrigee.example');
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));

    expect(await screen.findByRole('dialog', { name: 'Invitation envoyée' })).toHaveTextContent(
      "L'invitation est partie à lina@corrigee.example.",
    );
    expect(writesOf(sent)).toEqual([
      [`${SCHOOL}/resend-invite`, { email: 'lina@corrigee.example' }],
    ]);
    // The page shows what the school looks like now.
    await waitFor(() => expect(sent.filter(({ path }) => path === SCHOOL)).toHaveLength(2));
  });

  it('gives the link to pass on when the e-mail did not leave', async () => {
    const { user } = await openPage(
      {},
      { [`POST ${SCHOOL}/resend-invite`]: () => anInvite('lina@ecole.example', false) },
    );

    await user.click(button("Renvoyer l'invitation"));
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));

    const answer = await screen.findByRole('dialog', { name: "L'e-mail n'est pas parti" });
    expect(answer).toHaveTextContent('Transmettez vous-même ce lien à lina@ecole.example.');
    expect(inDialog().getByLabelText("Lien d'invitation")).toHaveValue(
      'https://klasso.test/register?token=nouveau',
    );
    await user.click(inDialog().getByRole('button', { name: /^Copier/ }));
    expect(await navigator.clipboard.readText()).toBe('https://klasso.test/register?token=nouveau');
    expect(inDialog().getByRole('button', { name: /^Copié/ })).toBeInTheDocument();
  });

  it('keeps the link on screen until somebody says that they are done with it', async () => {
    const { user } = await openPage(
      {},
      { [`POST ${SCHOOL}/resend-invite`]: () => anInvite('lina@ecole.example', false) },
    );
    await user.click(button("Renvoyer l'invitation"));
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));
    const answer = await screen.findByRole('dialog', { name: "L'e-mail n'est pas parti" });

    // What the back gesture of a phone and the Escape key send: the link is not given twice.
    fireEvent(answer, new Event('cancel', { cancelable: true }));
    expect(answer).toBeInTheDocument();
    await user.click(inDialog().getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says why the invitation could not be sent, and keeps what was typed', async () => {
    const { user } = await openPage(
      {},
      { [`POST ${SCHOOL}/resend-invite`]: () => refuseWith(409, 'INVITED_ADDRESS_HAS_ACCOUNT') },
    );

    await user.click(button("Renvoyer l'invitation"));
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));

    expect(await inDialog().findByRole('alert')).toHaveTextContent(
      /Cette adresse a déjà un compte dans cet établissement/,
    );
    expect(inDialog().getByLabelText(/Adresse e-mail/)).toHaveValue('lina@ecole.example');
  });

  it.each([
    ['expired', 'lina@ecole.example', 'Invitation expirée', "Renvoyer l'invitation"],
    ['consumed', null, 'Pas de directeur', 'Inviter le directeur'],
    [null, null, 'Pas de directeur', 'Inviter le directeur'],
  ] as const)('names what is missing (%s)', async (inviteStatus, invitedEmail, state, action) => {
    await openPage({ inviteStatus, invitedEmail });

    expect(direction()).toHaveTextContent(state);
    expect(within(direction()).getByRole('button', { name: action })).toBeInTheDocument();
  });
});

describe('A school that is in use', () => {
  const inUse = { adminOnboarded: true, inviteStatus: 'consumed', usersCount: 14 } as const;

  it('lets the platform name another director', async () => {
    const { sent, user } = await openPage(inUse, {
      [`POST ${SCHOOL}/director-invitations`]: () => anInvite('sami@ecole.example'),
    });
    expect(direction()).toHaveTextContent('Direction active');

    await user.click(button('Nommer un autre directeur'));
    expect(inDialog().getByLabelText(/Adresse e-mail/)).toHaveValue('');
    await user.type(inDialog().getByLabelText(/Adresse e-mail/), 'sami@ecole.example');
    await user.click(inDialog().getByRole('button', { name: "Envoyer l'invitation" }));

    await screen.findByRole('dialog', { name: 'Invitation envoyée' });
    expect(writesOf(sent)).toEqual([
      [`${SCHOOL}/director-invitations`, { email: 'sami@ecole.example' }],
    ]);
  });

  it('shows the invitation of the second director while it waits', async () => {
    await openPage({ ...inUse, inviteStatus: 'pending', invitedEmail: 'sami@ecole.example' });

    expect(direction()).toHaveTextContent('Direction active');
    expect(direction()).toHaveTextContent('sami@ecole.example');
  });

  it('describes the school in words', async () => {
    await openPage(inUse);

    const school = screen.getByRole('region', { name: 'Établissement' });
    expect(school).toHaveTextContent("Jardin d'enfants");
    expect(school).toHaveTextContent('Arabe');
    expect(school).toHaveTextContent('14');
    expect(school).toHaveTextContent('02/11/2026');
    expect(document.body).not.toHaveTextContent(/KINDERGARTEN|[✓⏳⚠↗←]/);
  });
});

describe('The address of a school', () => {
  it('offers nothing when the platform cannot create it', async () => {
    await openPage();

    expect(screen.getByRole('region', { name: "Adresse propre à l'école" })).toHaveTextContent(
      /La création automatique des adresses n'est pas activée/,
    );
    expect(screen.queryByRole('button', { name: /adresse propre/ })).not.toBeInTheDocument();
  });

  it('is created again on request, and says why when it is refused', async () => {
    const { sent, user } = await openPage(
      { isDomainAutomated: true, domainStatus: 'FAILED' },
      { [`POST ${SCHOOL}/domain/retry`]: () => refuseWith(400, 'DOMAIN_AUTOMATION_DISABLED') },
    );

    await user.click(button("Recréer l'adresse propre"));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "La création automatique des adresses d'école n'est pas activée.",
    );
    expect(writesOf(sent)).toEqual([[`${SCHOOL}/domain/retry`, undefined]]);
  });
});
