import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import AppointmentsPage from '../page';
import { appointment, NOW, slot, TYPES, YESTERDAY } from './fake-appointments';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const child = (id: string, firstName: string) => ({ id, firstName, lastName: 'Ben Ali' });
const LEILA = { id: 'slot2', staffUserId: 'leila', staffName: 'Leila Mansour' };
const DIRECTOR = { ...LEILA, staffRole: 'SCHOOL_ADMIN' } as const;

function schoolWith(
  { mine = [], slots = [] }: Record<string, unknown[]>,
  routes: Routes = {},
): SentRequest[] {
  return fakeSchoolRoutes({
    'GET /api/appointments/mine': () => mine,
    'GET /api/appointments/slots': () => slots,
    'GET /api/appointments/types': () => TYPES,
    'GET /api/students/my-children': () => [child('lina', 'Lina'), child('adam', 'Adam')],
    ...routes,
  });
}

const sentBy = (sent: SentRequest[], method: string) =>
  sent.filter((request) => request.method === method);

const timeWith = (person: string) =>
  screen.findByRole('button', { name: new RegExp(`Réserver.*15:00 – 15:20.*${person}`) });

const openPage = () =>
  renderScreen(
    <>
      <AppointmentsPage />
      <Toaster />
    </>,
  );

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  signIn('PARENT');
  inSchoolOf('PRIMARY_SCHOOL');
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Appointments, for a parent', () => {
  it('says with whom each free time is, two at the same hour included', async () => {
    schoolWith({ slots: [slot(), slot(DIRECTOR)] });
    openPage();

    expect(await timeWith('Sami Gharbi')).toBeInTheDocument();
    expect(await timeWith('Leila Mansour')).toBeInTheDocument();
    const teacher = within(screen.getByRole('heading', { name: 'Sami Gharbi' }).closest('li')!);
    expect(teacher.getByText('Enseignant')).toBeInTheDocument();
    expect(teacher.getByText('jeudi 24 décembre 2026')).toBeInTheDocument();
    const director = within(screen.getByRole('heading', { name: 'Leila Mansour' }).closest('li')!);
    expect(director.getByText('Direction')).toBeInTheDocument();
  });

  it('invites who has no appointment to ask for one, and leads to the free times', async () => {
    const user = userEvent.setup();
    schoolWith({ slots: [slot()] });
    openPage();

    const nothing = await screen.findByRole('status', { name: 'Aucun rendez-vous prévu' });
    expect(nothing.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('aucun-rendez-vous'),
    );
    await user.click(within(nothing).getByRole('button', { name: 'Demander un rendez-vous' }));

    expect(screen.getByRole('heading', { name: 'Créneaux libres' })).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not offer to ask while there is no free time or no reason to choose', async () => {
    schoolWith({ slots: [] });
    const { unmount } = openPage();
    await screen.findByText(/Aucun créneau libre pour le moment/);
    expect(screen.getByRole('status', { name: 'Aucun rendez-vous prévu' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demander un rendez-vous' })).toBeNull();
    unmount();

    schoolWith({ slots: [slot()] }, { 'GET /api/appointments/types': () => [] });
    openPage();
    await screen.findByText(/n'a pas encore indiqué les motifs/);
    expect(screen.queryByRole('button', { name: 'Demander un rendez-vous' })).toBeNull();
  });

  it('books with a person, for a reason and about a child', async () => {
    const user = userEvent.setup();
    const sent = schoolWith(
      { slots: [slot()] },
      { 'POST /api/appointments': () => appointment({ note: 'Elle a peur des contrôles.' }) },
    );
    openPage();

    await user.click(await timeWith('Sami Gharbi'));
    const form = within(screen.getByRole('dialog', { name: 'Réserver un rendez-vous' }));
    expect(
      form.getByText(/Sami Gharbi.*jeudi 24 décembre 2026.*15:00 – 15:20/),
    ).toBeInTheDocument();
    await user.selectOptions(form.getByLabelText(/Motif/), 'Suivi scolaire (20 min)');
    await user.selectOptions(form.getByLabelText(/Enfant concerné/), 'Lina Ben Ali');
    await user.type(form.getByLabelText(/Message/), 'Elle a peur des contrôles.');
    await user.click(form.getByRole('button', { name: 'Réserver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBy(sent, 'POST').map(({ path, body }) => [path, body])).toEqual([
      [
        '/api/appointments',
        { slotId: 'slot1', typeId: 'type1', studentId: 'lina', note: 'Elle a peur des contrôles.' },
      ],
    ]);
    expect(await screen.findByText(/Rendez-vous réservé/)).toBeInTheDocument();
    await waitFor(() =>
      expect(sent.filter(({ path }) => path === '/api/appointments/mine')).toHaveLength(2),
    );
  });

  it('lets the message be typed from right to left when it is in Arabic', async () => {
    schoolWith({ slots: [slot()] });
    openPage();

    await userEvent.click(await timeWith('Sami Gharbi'));

    expect(screen.getByLabelText(/Message/)).toHaveAttribute('dir', 'auto');
  });

  it('says inside the window that somebody was faster, even when it was the last free time', async () => {
    const user = userEvent.setup();
    const free = [slot()];
    schoolWith(
      { slots: free },
      {
        'POST /api/appointments': () => {
          free.pop();
          return refuseWith(409, 'SLOT_NOT_AVAILABLE');
        },
      },
    );
    openPage();

    await user.click(await timeWith('Sami Gharbi'));
    const form = within(screen.getByRole('dialog'));
    await user.type(form.getByLabelText(/Message/), 'Bonjour');
    await user.click(form.getByRole('button', { name: 'Réserver' }));

    expect(await screen.findByText(/Aucun créneau libre pour le moment/)).toBeInTheDocument();
    expect(form.getByText(/plus libre/)).toBeInTheDocument();
    expect(form.getByLabelText(/Message/)).toHaveValue('Bonjour');
  });

  it('explains that nothing can be booked while the school has given no reason to choose', async () => {
    schoolWith({ slots: [slot()] }, { 'GET /api/appointments/types': () => [] });
    openPage();

    expect(await screen.findByText(/n'a pas encore indiqué les motifs/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sami Gharbi' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Réserver/ })).not.toBeInTheDocument();
  });

  it('offers to try again when nothing could be read, instead of saying that nothing is free', async () => {
    const down = () => refuseWith(503, 'UNAVAILABLE');
    schoolWith({}, { 'GET /api/appointments/mine': down, 'GET /api/appointments/slots': down });
    openPage();

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Réessayer' })).toHaveLength(2),
    );
    expect(screen.queryByText(/^Aucun/)).not.toBeInTheDocument();
  });

  it('shows whom they meet and why, and lets them cancel until the time comes', async () => {
    const user = userEvent.setup();
    const sent = schoolWith(
      {
        mine: [
          appointment({ status: 'CONFIRMED', note: 'Elle a peur des contrôles.' }),
          appointment({ id: 'a2', status: 'CONFIRMED', typeName: 'Inscription' }, YESTERDAY),
        ],
      },
      { 'POST /api/appointments/a1/cancel': () => appointment({ status: 'CANCELLED' }) },
    );
    openPage();

    const coming = within((await screen.findByText('Suivi scolaire')).closest('li')!);
    expect(coming.getByText(/jeudi 24 décembre 2026.*15:00 – 15:20/)).toBeInTheDocument();
    expect(coming.getByText(/Sami Gharbi/)).toBeInTheDocument();
    expect(coming.getByText(/Lina Ben Ali/)).toBeInTheDocument();
    expect(coming.getByText('Confirmé')).toBeInTheDocument();
    const over = within(screen.getByText('Inscription').closest('li')!);
    expect(over.queryByRole('button')).not.toBeInTheDocument();

    await user.click(coming.getByRole('button', { name: /^Annuler/ }));
    await user.click(screen.getByRole('button', { name: 'Annuler le rendez-vous' }));

    expect(await screen.findByText(/Rendez-vous annulé/)).toBeInTheDocument();
    expect(sentBy(sent, 'POST').map(({ path }) => path)).toEqual(['/api/appointments/a1/cancel']);
  });
});
