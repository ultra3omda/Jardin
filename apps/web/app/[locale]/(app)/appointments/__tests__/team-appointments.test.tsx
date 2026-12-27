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

const TEAM = [
  { id: 'salma', firstName: 'Salma', lastName: 'Trabelsi', role: 'SCHOOL_ADMIN' },
  { id: 'sami', firstName: 'Sami', lastName: 'Gharbi', role: 'TEACHER' },
];

const REQUIRED = 'Ce champ est obligatoire.';

const pageOf = (items: unknown[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

function schoolWith(
  { upcoming = [], past = [], slots = [] }: Record<string, unknown[]>,
  routes: Routes = {},
): SentRequest[] {
  return fakeSchoolRoutes({
    'GET /api/appointments': () => pageOf(upcoming),
    'GET /api/appointments/past': () => pageOf(past),
    'GET /api/appointments/slots': () => slots,
    'GET /api/appointments/types': () => TYPES,
    'GET /api/appointments/staff': () => TEAM,
    ...routes,
  });
}

const sentBy = (sent: SentRequest[], method: string) =>
  sent.filter((request) => request.method === method);

const readings = (sent: SentRequest[], path: string) =>
  sent.filter((request) => request.method === 'GET' && request.path === path).length;

const rowOf = async (parent: string) => within((await screen.findByText(parent)).closest('tr')!);

const openPage = () =>
  renderScreen(
    <>
      <AppointmentsPage />
      <Toaster />
    </>,
  );

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Appointments, for the team', () => {
  describe('answering families', () => {
    it('says who asks, about whom, why, when and with whom', async () => {
      schoolWith({ upcoming: [appointment({ note: 'Elle a peur des contrôles.' })] });
      openPage();

      const row = await rowOf('Nadia Ben Ali');
      expect(row.getByText(/Lina Ben Ali/)).toBeInTheDocument();
      // Under the name for a phone, and in its column on a wide screen.
      expect(row.getAllByText('Suivi scolaire')).toHaveLength(2);
      expect(row.getAllByText(/Elle a peur des contrôles\./)).toHaveLength(2);
      expect(row.getAllByText('jeudi 24 décembre 2026')).toHaveLength(2);
      expect(row.getAllByText('15:00 – 15:20')).toHaveLength(2);
      expect(row.getAllByText(/Sami Gharbi/)).toHaveLength(2);
      expect(row.getAllByText('Demandé')).toHaveLength(2);
    });

    it('names its buttons after the family, for those who hear them one by one', async () => {
      schoolWith({ upcoming: [appointment()] });
      openPage();

      const button = await screen.findByRole('button', {
        name: 'Confirmer : rendez-vous de Nadia Ben Ali',
      });

      expect(button).toHaveTextContent(/^Confirmer$/);
      expect(button.closest('table')!.parentElement).toHaveClass('overflow-x-auto');
    });

    it('counts them', async () => {
      schoolWith({ upcoming: [appointment(), appointment({ id: 'a2' })] });
      openPage();

      expect(await screen.findByText('2 rendez-vous')).toBeInTheDocument();
    });

    it('confirms a request', async () => {
      const user = userEvent.setup();
      const sent = schoolWith(
        { upcoming: [appointment()] },
        { 'PATCH /api/appointments/a1': () => appointment({ status: 'CONFIRMED' }) },
      );
      openPage();

      const row = await rowOf('Nadia Ben Ali');
      await user.click(row.getByRole('button', { name: /^Confirmer/ }));

      expect(await screen.findByText(/Rendez-vous confirmé/)).toBeInTheDocument();
      expect(sentBy(sent, 'PATCH').map(({ body }) => body)).toEqual([{ status: 'CONFIRMED' }]);
      await waitFor(() => expect(readings(sent, '/api/appointments')).toBe(2));
    });

    it('asks before it cancels, and nothing is sent to who changes their mind', async () => {
      const user = userEvent.setup();
      const sent = schoolWith(
        { upcoming: [appointment({ status: 'CONFIRMED' })] },
        { 'PATCH /api/appointments/a1': () => appointment({ status: 'CANCELLED' }) },
      );
      openPage();
      const row = await rowOf('Nadia Ben Ali');

      await user.click(row.getByRole('button', { name: /^Annuler/ }));
      const dialog = within(screen.getByRole('dialog', { name: 'Annuler ce rendez-vous ?' }));
      await user.click(dialog.getByRole('button', { name: 'Garder le rendez-vous' }));
      expect(sentBy(sent, 'PATCH')).toEqual([]);

      await user.click(row.getByRole('button', { name: /^Annuler/ }));
      await user.click(screen.getByRole('button', { name: 'Annuler le rendez-vous' }));

      expect(await screen.findByText(/Rendez-vous annulé/)).toBeInTheDocument();
      expect(sentBy(sent, 'PATCH').map(({ body }) => body)).toEqual([{ status: 'CANCELLED' }]);
    });

    it('says why an appointment could not be changed, and shows what became of it', async () => {
      const user = userEvent.setup();
      const sent = schoolWith(
        { upcoming: [appointment()] },
        { 'PATCH /api/appointments/a1': () => refuseWith(409, 'APPOINTMENT_CLOSED') },
      );
      openPage();

      const row = await rowOf('Nadia Ben Ali');
      await user.click(row.getByRole('button', { name: /^Confirmer/ }));

      expect(await screen.findByText(/déjà terminé ou annulé/)).toBeInTheDocument();
      await waitFor(() => expect(readings(sent, '/api/appointments')).toBe(2));
    });

    it('notes whether the family came once the time has passed, not before', async () => {
      const user = userEvent.setup();
      const sent = schoolWith(
        {
          upcoming: [appointment({ status: 'CONFIRMED' })],
          past: [
            appointment({ id: 'a2', status: 'CONFIRMED', parentName: 'Ali Jaziri' }, YESTERDAY),
          ],
        },
        { 'PATCH /api/appointments/a2': () => appointment({ id: 'a2', status: 'NO_SHOW' }) },
      );
      openPage();

      const coming = await rowOf('Nadia Ben Ali');
      expect(coming.queryByRole('button', { name: /^(Passé|Absent)/ })).not.toBeInTheDocument();

      await user.click(screen.getByRole('tab', { name: 'Passés' }));
      const over = await rowOf('Ali Jaziri');
      expect(over.getByRole('button', { name: /^Passé/ })).toBeInTheDocument();
      expect(over.queryByRole('button', { name: /^Confirmer/ })).not.toBeInTheDocument();
      await user.click(over.getByRole('button', { name: /^Absent/ }));

      await waitFor(() => expect(sentBy(sent, 'PATCH')).toHaveLength(1));
      expect(sentBy(sent, 'PATCH')[0]!.body).toEqual({ status: 'NO_SHOW' });
      // The button keeps its name to the end: what is confirmed says the same words.
      expect(await screen.findByText('Noté : absent au rendez-vous.')).toBeInTheDocument();
    });

    it('says where each one stands with a word and a shape, never a colour alone', async () => {
      const standing = ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const;
      schoolWith({
        upcoming: standing.map((status) =>
          appointment({ id: status, status, parentName: `Parent ${status}` }),
        ),
      });
      openPage();

      const chipOf = async (status: string, word: string) =>
        (await rowOf(`Parent ${status}`)).getAllByText(word)[0]!.closest('[data-status]')!;
      const chips = [
        await chipOf('REQUESTED', 'Demandé'),
        await chipOf('CONFIRMED', 'Confirmé'),
        await chipOf('COMPLETED', 'Passé'),
        await chipOf('CANCELLED', 'Annulé'),
        await chipOf('NO_SHOW', 'Absent au rendez-vous'),
      ];
      expect(chips.map((chip) => chip.getAttribute('data-status'))).toEqual([
        'info',
        'positive',
        'neutral',
        'neutral',
        'caution',
      ]);
      for (const chip of chips) expect(chip.querySelector('svg')).toBeInTheDocument();
    });

    it('keeps one filled button on the page: an answer is outlined', async () => {
      schoolWith({ upcoming: [appointment()] });
      openPage();

      const row = await rowOf('Nadia Ben Ali');
      expect(row.getByRole('button', { name: /^Confirmer/ })).toHaveClass('border-control');
      expect(screen.getByRole('button', { name: /Nouveau créneau/ })).toHaveClass('bg-primary');
    });

    it('offers nothing more for an appointment that is over or cancelled', async () => {
      schoolWith({ upcoming: [appointment({ status: 'CANCELLED' })] });
      openPage();

      const row = await rowOf('Nadia Ben Ali');
      expect(row.getAllByText('Annulé')).toHaveLength(2);
      expect(row.queryByRole('button')).not.toBeInTheDocument();
    });
  });

  describe('opening times', () => {
    const openForm = async () => {
      const user = userEvent.setup();
      openPage();
      // The usual length of an appointment comes from the types.
      await screen.findByText('Inscription');
      await user.click(screen.getByRole('button', { name: /Nouveau créneau/ }));
      return { user, form: within(screen.getByRole('dialog', { name: 'Nouveau créneau' })) };
    };

    it('opens one for a teacher, by the clock of the school', async () => {
      const sent = schoolWith({}, { 'POST /api/appointments/slots': () => slot() });
      const { user, form } = await openForm();

      await user.selectOptions(
        await form.findByLabelText(/Avec qui/),
        await form.findByRole('option', { name: 'Sami Gharbi (Enseignant)' }),
      );
      await user.type(form.getByLabelText(/Jour/), '2026-12-24');
      await user.type(form.getByLabelText(/Début/), '15:00');
      expect(form.getByLabelText(/Fin/)).toHaveValue('15:20');
      await user.click(form.getByRole('button', { name: 'Créer le créneau' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(sentBy(sent, 'POST').map(({ body }) => body)).toEqual([
        {
          staffUserId: 'sami',
          startsAt: '2026-12-24T14:00:00.000Z',
          endsAt: '2026-12-24T14:20:00.000Z',
        },
      ]);
      await waitFor(() => expect(readings(sent, '/api/appointments/slots')).toBe(2));
    });

    it('keeps the end that was chosen', async () => {
      schoolWith({});
      const { user, form } = await openForm();

      await user.type(form.getByLabelText(/Fin/), '16:00');
      await user.type(form.getByLabelText(/Début/), '15:00');

      expect(form.getByLabelText(/Fin/)).toHaveValue('16:00');
    });

    it('sends nothing without a person, a day and times in the right order', async () => {
      const sent = schoolWith({});
      const { user, form } = await openForm();

      await user.type(form.getByLabelText(/Début/), '15:00');
      await user.clear(form.getByLabelText(/Fin/));
      await user.type(form.getByLabelText(/Fin/), '14:00');
      await user.click(form.getByRole('button', { name: 'Créer le créneau' }));

      await form.findAllByRole('alert');
      expect(form.getByLabelText(/Avec qui/)).toHaveAccessibleDescription(REQUIRED);
      expect(form.getByLabelText(/Jour/)).toHaveAccessibleDescription(REQUIRED);
      expect(form.getByLabelText(/Fin/)).toHaveAccessibleDescription(
        'La fin doit être après le début.',
      );
      expect(sentBy(sent, 'POST')).toEqual([]);
    });

    it('says inside the window why a time is refused, and keeps what was typed', async () => {
      schoolWith({}, { 'POST /api/appointments/slots': () => refuseWith(409, 'SLOT_OVERLAP') });
      const { user, form } = await openForm();
      await user.selectOptions(
        form.getByLabelText(/Avec qui/),
        await form.findByRole('option', { name: 'Sami Gharbi (Enseignant)' }),
      );
      await user.type(form.getByLabelText(/Jour/), '2026-12-24');
      await user.type(form.getByLabelText(/Début/), '15:00');
      await user.click(form.getByRole('button', { name: 'Créer le créneau' }));

      expect(await form.findByText(/déjà un créneau à cette heure/)).toBeInTheDocument();
      expect(form.getByLabelText(/Début/)).toHaveValue('15:00');
    });

    it('lets teachers open their own only, and leaves the types to the direction', async () => {
      signIn('TEACHER');
      inSchoolOf('PRIMARY_SCHOOL');
      const sent = schoolWith({}, { 'POST /api/appointments/slots': () => slot() });
      const { user, form } = await openForm();

      expect(form.queryByLabelText(/Avec qui/)).not.toBeInTheDocument();
      await user.type(form.getByLabelText(/Jour/), '2026-12-24');
      await user.type(form.getByLabelText(/Début/), '15:00');
      await user.click(form.getByRole('button', { name: 'Créer le créneau' }));

      await waitFor(() => expect(sentBy(sent, 'POST')).toHaveLength(1));
      expect(sentBy(sent, 'POST')[0]!.body).toMatchObject({ staffUserId: 'user-TEACHER' });
      expect(screen.queryByRole('button', { name: /Nouveau type/ })).not.toBeInTheDocument();
    });

    it('takes back a time that nobody booked', async () => {
      const user = userEvent.setup();
      const sent = schoolWith(
        { slots: [slot()] },
        { 'DELETE /api/appointments/slots/slot1': () => null },
      );
      openPage();

      await user.click(
        await screen.findByRole('button', { name: /Supprimer .*15:00 – 15:20.*Sami Gharbi/ }),
      );
      await user.click(screen.getByRole('button', { name: 'Supprimer le créneau' }));

      expect(await screen.findByText('Créneau supprimé.')).toBeInTheDocument();
      expect(sentBy(sent, 'DELETE')).toHaveLength(1);
      await waitFor(() => expect(readings(sent, '/api/appointments/slots')).toBe(2));
    });
  });

  it('says inside the window that a type could not be created, and keeps what was typed', async () => {
    const user = userEvent.setup();
    const sent = schoolWith(
      {},
      { 'POST /api/appointments/types': () => refuseWith(503, 'UNAVAILABLE') },
    );
    openPage();

    await user.click(await screen.findByRole('button', { name: /Nouveau type/ }));
    const form = within(screen.getByRole('dialog', { name: 'Nouveau type de rendez-vous' }));
    await user.click(form.getByRole('button', { name: 'Créer le type' }));
    await waitFor(() => expect(form.getByLabelText(/Nom/)).toHaveAccessibleDescription(REQUIRED));
    expect(sentBy(sent, 'POST')).toEqual([]);

    await user.type(form.getByLabelText(/Nom/), 'Orientation');
    await user.click(form.getByRole('button', { name: 'Créer le type' }));

    expect(await form.findByText(/momentanément indisponible/)).toBeInTheDocument();
    expect(form.getByLabelText(/Nom/)).toHaveValue('Orientation');
    expect(sentBy(sent, 'POST')[0]!.body).toEqual({ name: 'Orientation', durationMin: 30 });
  });

  it('offers to try again when nothing could be read, instead of an empty agenda', async () => {
    const down = () => refuseWith(503, 'UNAVAILABLE');
    schoolWith(
      {},
      {
        'GET /api/appointments': down,
        'GET /api/appointments/slots': down,
        'GET /api/appointments/types': down,
      },
    );
    openPage();

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Réessayer' })).toHaveLength(3),
    );
    expect(screen.queryByText(/^Aucun/)).not.toBeInTheDocument();
  });
});
