/** What the team does, on the phone, with the appointments that families ask for. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { ToastProvider } from '@klasso/ui-mobile';

import ManageAppointmentsScreen from '@/app/(app)/manage/appointments';
import { WrittenText } from '@/components/ui/written-text';
import type { Appointment } from '@/lib/api/appointments';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';
import { appointment, NOW, YESTERDAY } from './support/appointments';

const UPCOMING = 'GET /api/appointments';
const PAST = 'GET /api/appointments/past';
const ONE = 'PATCH /api/appointments/a1';
const WITH_NADIA = 'rendez-vous avec Nadia Ben Ali';

type Routes = Parameters<typeof installFakeApi>[0];

const page = (items: Appointment[]) => json(200, { items, total: items.length });

const schoolWith = (upcoming: Appointment[], routes: Routes = {}) =>
  installFakeApi({ [UPCOMING]: () => page(upcoming), [PAST]: () => page([]), ...routes });

async function openScreenAs(role: UserRole = 'SCHOOL_ADMIN', withToasts = false) {
  await openSession(sessionOf({ ...PARENT, role }, 'current'));
  const screen = <ManageAppointmentsScreen />;
  return render(
    <WithQueries>{withToasts ? <ToastProvider>{screen}</ToastProvider> : screen}</WithQueries>,
  );
}

beforeEach(() => useFakeClock(NOW));

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('says who asks, about whom, why, when and with whom', async () => {
  schoolWith([appointment({ note: 'Elle a peur des contrôles.' })]);
  const screen = await openScreenAs();

  expect(screen.shows('Nadia Ben Ali')).toBe(true);
  expect(screen.shows('pour Lina Ben Ali')).toBe(true);
  expect(screen.shows('Suivi scolaire')).toBe(true);
  // The one place for what people write: each paragraph runs in the direction of its language.
  expect(screen.root.findByType(WrittenText).props.children).toBe('Elle a peur des contrôles.');
  expect(screen.shows('jeudi 24 décembre 2026, 15:00 – 15:20')).toBe(true);
  expect(screen.shows('avec Sami Gharbi')).toBe(true);
  expect(screen.shows('Demandé')).toBe(true);
});

it('does not tell teachers that they are the ones expected', async () => {
  schoolWith([appointment()]);
  const screen = await openScreenAs('TEACHER');

  expect(screen.shows('Nadia Ben Ali')).toBe(true);
  expect(screen.shows('avec Sami Gharbi')).toBe(false);
});

it('confirms a request, and reads the agenda again', async () => {
  const api = schoolWith([appointment()], {
    [ONE]: () => json(200, appointment({ status: 'CONFIRMED' })),
  });
  const screen = await openScreenAs();

  await screen.press(`Confirmer : ${WITH_NADIA}`);

  expect(api.callsTo(ONE).map(({ body }) => body)).toEqual([{ status: 'CONFIRMED' }]);
  expect(api.callsTo(UPCOMING)).toHaveLength(2);
});

it('says on the appointment itself why nothing changed', async () => {
  const reason = 'Ce rendez-vous est déjà terminé ou annulé. Rechargez la liste.';
  schoolWith([appointment()], {
    [ONE]: () => json(409, { code: 'APPOINTMENT_CLOSED' }),
  });
  const screen = await openScreenAs();

  await screen.press(`Confirmer : ${WITH_NADIA}`);

  expect(screen.byRole('alert').children.join('')).toContain(reason);
});

it('asks before it cancels, and says when it could not', async () => {
  const api = schoolWith([appointment({ status: 'CONFIRMED' })], {
    [ONE]: (_, nth) =>
      nth === 1 ? json(500, {}) : json(200, appointment({ status: 'CANCELLED' })),
  });
  const screen = await openScreenAs();

  await screen.press(`Annuler : ${WITH_NADIA}`);
  expect(screen.shows('15:00 – 15:20, avec Nadia Ben Ali')).toBe(true);
  await screen.press('Non, garder');
  expect(api.callsTo(ONE)).toHaveLength(0);

  await screen.press(`Annuler : ${WITH_NADIA}`);
  await screen.press('Oui, annuler');
  expect(screen.shows("Rien n'est annulé.")).toBe(true);

  await screen.press('Oui, annuler');
  expect(api.callsTo(ONE).map(({ body }) => body)).toEqual([
    { status: 'CANCELLED' },
    { status: 'CANCELLED' },
  ]);
  expect(screen.allByRole('button', 'Oui, annuler')).toHaveLength(0);
});

it('notes whether the family came once the time has passed, not before', async () => {
  const over = appointment({ id: 'a2', status: 'CONFIRMED', parentName: 'Ali Jaziri' }, YESTERDAY);
  const api = schoolWith([appointment({ status: 'CONFIRMED' })], {
    [PAST]: () => page([over]),
    'PATCH /api/appointments/a2': () => json(200, { ...over, status: 'NO_SHOW' }),
  });
  const screen = await openScreenAs();
  expect(screen.allByRole('button', `Terminé : ${WITH_NADIA}`)).toHaveLength(0);

  await screen.press('Passés', 'tab');
  expect(screen.allByRole('button', 'Terminé : rendez-vous avec Ali Jaziri')).toHaveLength(1);
  await screen.press('Absent : rendez-vous avec Ali Jaziri');

  expect(api.callsTo('PATCH /api/appointments/a2').map(({ body }) => body)).toEqual([
    { status: 'NO_SHOW' },
  ]);
});

it('offers to try again when the agenda could not be read, instead of an empty one', async () => {
  schoolWith([], { [UPCOMING]: () => json(503, {}) });
  const screen = await openScreenAs();
  await screen.wait(10_000);

  expect(screen.allByRole('button', 'Réessayer')).toHaveLength(1);
  expect(screen.shows('Aucun rendez-vous')).toBe(false);
});

it('says what was noted with the words of the button, then shows the state it leaves', async () => {
  const over = appointment({ id: 'a2', status: 'CONFIRMED', parentName: 'Ali Jaziri' }, YESTERDAY);
  let stored = over;
  schoolWith([], {
    [PAST]: () => page([stored]),
    'PATCH /api/appointments/a2': () => {
      stored = { ...over, status: 'NO_SHOW' };
      return json(200, stored);
    },
  });
  const screen = await openScreenAs('SCHOOL_ADMIN', true);
  await screen.press('Passés', 'tab');

  await screen.press('Absent : rendez-vous avec Ali Jaziri');

  // The button names the action, the toast says it is done, the chip names the state: as on the site.
  expect(screen.shows('Absence notée.')).toBe(true);
  expect(screen.allByRole('text', 'Absent au rendez-vous')).toHaveLength(1);
  // The toast is still up: a test renderer does not see the night it is written on.
  screen.unmount();
});

it('calls an appointment that took place « Passé », as the site does', async () => {
  const done = appointment({ id: 'a3', status: 'COMPLETED', parentName: 'Ali Jaziri' }, YESTERDAY);
  schoolWith([], { [PAST]: () => page([done]) });
  const screen = await openScreenAs();

  await screen.press('Passés', 'tab');

  expect(screen.allByRole('text', 'Passé')).toHaveLength(1);
});
