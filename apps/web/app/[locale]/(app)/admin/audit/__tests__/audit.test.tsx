import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { AuditEntry } from '@/lib/api/admin-audit';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';

import AdminAuditPage from '../page';

const PUPIL = 'a'.repeat(24);
const SCHOOL = 'b'.repeat(24);
const AUDIT = 'GET /api/admin/audit';

const anEntry = (overrides: Partial<AuditEntry> = {}): AuditEntry => ({
  id: 'e1',
  action: 'student.deleted',
  resource: 'student',
  tenantId: SCHOOL,
  tenantSlug: 'les-oliviers',
  tenantName: 'Les Oliviers',
  isDemo: false,
  userId: 'u1',
  userEmail: 'rim@ecole.test',
  ip: '192.0.2.7',
  metadata: { studentId: PUPIL },
  listLengths: {},
  createdAt: '2026-10-05T07:30:00.000Z',
  ...overrides,
});

const aPage = (items: AuditEntry[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 25,
});

function openPage(audit: (request: SentRequest) => unknown = () => aPage([anEntry()])) {
  const sent = fakeSchoolRoutes({
    [AUDIT]: audit,
    'GET /api/admin/tenants': () => [{ id: SCHOOL, name: 'Les Oliviers' }],
  });
  const user = userEvent.setup();
  render(<AdminAuditPage />, { wrapper: frenchTab() });
  return { sent, user };
}

const asked = (sent: SentRequest[]) =>
  sent
    .filter(({ path }) => path === '/api/admin/audit')
    .map(({ query }) => Object.fromEntries(query));

const table = async () => within(await screen.findByRole('table', { name: "Journal d'audit" }));

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('The audit log of the platform', () => {
  it('shows who did what, where, with the name and the code of the action', async () => {
    openPage();

    const log = await table();

    expect(log.getByText('Élève archivé')).toBeInTheDocument();
    expect(log.getByText('student.deleted')).toBeInTheDocument();
    expect(log.getByText('rim@ecole.test')).toBeInTheDocument();
    expect(log.getByText('192.0.2.7')).toBeInTheDocument();
    expect(log.getByRole('link', { name: 'Les Oliviers' })).toHaveAttribute(
      'href',
      `/admin/tenants/${SCHOOL}`,
    );
  });

  it('names what the platform and the sales agents did too', async () => {
    openPage(() =>
      aPage([
        anEntry({ action: 'admin.tenant.created', resource: 'tenant' }),
        anEntry({ id: 'e2', action: 'commercial.contract.attached', resource: 'contract' }),
      ]),
    );

    const log = await table();

    expect(log.getByText('École créée')).toBeInTheDocument();
    expect(log.getByText('Contrat ajouté')).toBeInTheDocument();
  });

  it('says what an event was about once its details are open', async () => {
    const { user } = openPage(() =>
      aPage([
        anEntry({ metadata: { studentId: PUPIL, note: '<i>x</i>' } }),
        anEntry({ id: 'e2', action: 'admin.tenant.created', resource: 'tenant', isDemo: true }),
      ]),
    );
    const log = await table();
    expect(log.queryByText(PUPIL)).not.toBeInTheDocument();

    await user.click(log.getAllByRole('button', { name: /^Détails/ })[0]);

    const details = within(screen.getByRole('region', { name: /^Détails/ }));
    expect(details.getByText(PUPIL)).toBeInTheDocument();
    expect(details.getByText('<i>x</i>')).toBeInTheDocument();
    expect(details.getByText('student')).toBeInTheDocument();
  });

  it('says in words what the platform did, and names the school', async () => {
    const { user } = openPage(() =>
      aPage([
        anEntry({
          action: 'admin.invite_token.mint',
          resource: 'invite_token',
          metadata: {
            tenantId: SCHOOL,
            invitedEmail: 'lina@ecole.test',
            intendedRole: 'SCHOOL_ADMIN',
            expiresAt: '2026-10-19T07:30:00.000Z',
          },
        }),
      ]),
    );

    await user.click((await table()).getByRole('button', { name: /^Détails/ }));

    const details = within(screen.getByRole('region', { name: /^Détails/ }));
    for (const name of ['École', 'Adresse invitée', 'Rôle proposé', "Valable jusqu'au"]) {
      expect(details.getByText(name)).toBeInTheDocument();
    }
    expect(details.getByText('Les Oliviers')).toBeInTheDocument();
    expect(details.queryByText(SCHOOL)).not.toBeInTheDocument();
  });

  it('says who had a fee already in the same words as the school', async () => {
    const metadata = { created: 1, skipped: 24 };
    const { user } = openPage(() => aPage([anEntry({ action: 'fee.assigned', metadata })]));

    await user.click((await table()).getByRole('button', { name: /^Détails/ }));

    const details = within(screen.getByRole('region', { name: /^Détails/ }));
    expect(details.getByText("L'avaient déjà").nextSibling).toHaveTextContent('24');
  });

  it('marks what comes from a school of demonstration', async () => {
    openPage(() => aPage([anEntry(), anEntry({ id: 'e2', tenantName: 'Démo', isDemo: true })]));

    const [, real, demo] = (await table()).getAllByRole('row');

    expect(within(real).queryByText('Démonstration')).not.toBeInTheDocument();
    expect(within(demo).getByText('Démonstration')).toBeInTheDocument();
  });

  it('asks once for a word, not at each of its letters', async () => {
    const { sent, user } = openPage();
    await table();

    await user.type(screen.getByLabelText('Action'), 'admin.tenant');

    await waitFor(() => expect(asked(sent).at(-1)).toMatchObject({ action: 'admin.tenant' }));
    expect(asked(sent)).toHaveLength(2);
  });

  it('is asked for a person, a school, some days, demonstrations included', async () => {
    const { sent, user } = openPage();
    await screen.findByRole('option', { name: 'Les Oliviers' });

    await user.type(screen.getByLabelText('Personne'), 'rim');
    await user.selectOptions(screen.getByLabelText('École'), 'Les Oliviers');
    await user.type(screen.getByLabelText('Du'), '2026-10-01');
    await user.type(screen.getByLabelText('Au'), '2026-10-31');
    await user.click(screen.getByLabelText('Montrer aussi les écoles de démonstration'));

    await waitFor(() =>
      expect(asked(sent).at(-1)).toEqual({
        actor: 'rim',
        tenantId: SCHOOL,
        from: '2026-10-01',
        to: '2026-10-31',
        includeDemo: 'true',
        page: '1',
        pageSize: '25',
      }),
    );
  });

  it('turns the pages, and starts again at the first for another question', async () => {
    const { sent, user } = openPage(() => aPage([anEntry()], 60));

    await user.click(await screen.findByRole('button', { name: 'Suivant' }));
    await waitFor(() => expect(asked(sent).at(-1)).toMatchObject({ page: '2' }));
    await user.type(screen.getByLabelText('Personne'), 'rim');

    await waitFor(() => expect(asked(sent).at(-1)).toMatchObject({ page: '1', actor: 'rim' }));
  });

  it('says when nothing matches, and when the log cannot be read', async () => {
    let isDown = false;
    const { user } = openPage(() => (isDown ? refuseWith(503, 'DOWN') : aPage([])));
    expect(await screen.findByRole('status', { name: 'Aucun événement' })).toBeInTheDocument();

    isDown = true;
    await user.type(screen.getByLabelText('Action'), 'x');

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});
