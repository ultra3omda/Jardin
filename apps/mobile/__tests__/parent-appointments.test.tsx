/** How a parent asks to meet somebody of the school, and what became of it. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ParentAppointmentsScreen from '@/app/(app)/parent/appointments';
import type { Appointment, AppointmentSlot } from '@/lib/api/appointments';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';
import { appointment, NOW, slot, YESTERDAY } from './support/appointments';

const MINE = 'GET /api/appointments/mine';
const SLOTS = 'GET /api/appointments/slots';
const TYPES = 'GET /api/appointments/types';
const BOOK = 'POST /api/appointments';
const CANCEL = 'POST /api/appointments/a1/cancel';
const FIRST_TIME = 'Réserver 15:00 – 15:20, jeudi 24 décembre 2026';

const REASONS = [
  { id: 'type-1', name: 'Suivi scolaire', durationMin: 20 },
  { id: 'type-2', name: 'Inscription', durationMin: 30 },
];
const LINA = { id: 'lina', firstName: 'Lina', lastName: 'Ben Ali', className: 'CP-A' };
const DIRECTOR = {
  id: 'slot-2',
  staffUserId: 'leila',
  staffName: 'Leila Mansour',
  staffRole: 'SCHOOL_ADMIN',
} as const;

type Routes = Parameters<typeof installFakeApi>[0];

function schoolWith(
  { mine = [], slots = [] }: { mine?: Appointment[]; slots?: AppointmentSlot[] },
  routes: Routes = {},
) {
  return installFakeApi({
    [MINE]: () => json(200, mine),
    [SLOTS]: () => json(200, slots),
    [TYPES]: () => json(200, REASONS),
    'GET /api/students/my-children': () => json(200, [LINA]),
    ...routes,
  });
}

const openScreen = () =>
  render(
    <WithQueries>
      <ParentAppointmentsScreen />
    </WithQueries>,
  );

beforeEach(async () => {
  useFakeClock(NOW);
  await openSession(sessionOf(PARENT, 'current'));
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('shows the free times of the person chosen, and of nobody else', async () => {
  schoolWith({ slots: [slot(), slot({ ...DIRECTOR, startsAt: '2026-12-24T15:00:00.000Z' })] });
  const screen = await openScreen();
  expect(screen.allByRole('button', FIRST_TIME)).toHaveLength(0);

  await screen.press('Avec qui. Choisissez une personne');
  expect(screen.shows('Enseignant')).toBe(true);
  expect(screen.shows('Direction')).toBe(true);
  await screen.press('Sami Gharbi');

  expect(screen.allByRole('button', FIRST_TIME)).toHaveLength(1);
  expect(screen.shows('16:00')).toBe(false);
});

it('books with a person, for a reason, about a child and with a word', async () => {
  const api = schoolWith({ slots: [slot()] }, { [BOOK]: () => json(201, appointment()) });
  const screen = await openScreen();

  // Only one person has free times: there is nobody to choose.
  await screen.press(FIRST_TIME);
  expect(screen.shows('Sami Gharbi, jeudi 24 décembre 2026, 15:00 – 15:20')).toBe(true);
  await screen.press('Motif. Suivi scolaire');
  await screen.press('Inscription');
  await screen.press('Enfant concerné (optionnel). Aucun en particulier');
  await screen.press('Lina Ben Ali');
  await screen.type('Message (optionnel)', ' Elle a peur des contrôles. ');
  await screen.press('Réserver');

  expect(api.callsTo(BOOK).map(({ body }) => body)).toEqual([
    {
      slotId: 'slot-1',
      typeId: 'type-2',
      studentId: 'lina',
      note: 'Elle a peur des contrôles.',
    },
  ]);
  expect(screen.allByRole('button', 'Réserver')).toHaveLength(0);
  expect(api.callsTo(MINE)).toHaveLength(2);
  expect(api.callsTo(SLOTS)).toHaveLength(2);
});

it('says that somebody was faster and keeps the message, even when it was the last free time', async () => {
  const reason = "Ce créneau n'est plus libre. Choisissez-en un autre.";
  schoolWith(
    {},
    {
      [SLOTS]: (_, nth) => json(200, nth === 1 ? [slot()] : []),
      [BOOK]: () => json(409, { code: 'SLOT_NOT_AVAILABLE', message: reason }),
    },
  );
  const screen = await openScreen();

  await screen.press(FIRST_TIME);
  await screen.type('Message (optionnel)', 'Bonjour');
  await screen.press('Réserver');

  expect(screen.byRole('alert').children.join('')).toContain(reason);
  expect(screen.field('Message (optionnel)').props.value).toBe('Bonjour');
  expect(screen.shows('Aucun créneau libre pour le moment.')).toBe(true);
});

it('explains that nothing can be booked while the school has given no reason to choose', async () => {
  schoolWith({ slots: [slot()] }, { [TYPES]: () => json(200, []) });
  const screen = await openScreen();

  expect(screen.shows("n'a pas encore indiqué les motifs de rendez-vous")).toBe(true);
  expect(screen.allByRole('button', FIRST_TIME)).toHaveLength(0);
});

it('offers to try again when the free times could not be read, and still shows the rest', async () => {
  schoolWith({ mine: [appointment()] }, { [SLOTS]: () => json(503, {}) });
  const screen = await openScreen();
  await screen.wait(10_000);

  expect(screen.allByRole('button', 'Réessayer')).toHaveLength(1);
  expect(screen.shows('Aucun créneau')).toBe(false);
  expect(screen.shows('Suivi scolaire')).toBe(true);
});

it('shows whom they meet, about whom and why, and lets them cancel until the time comes', async () => {
  const api = schoolWith(
    {
      mine: [
        appointment({ status: 'CONFIRMED', note: 'Elle a peur des contrôles.' }),
        appointment(
          { id: 'a2', status: 'CONFIRMED' },
          { staffName: 'Leila Mansour', ...YESTERDAY },
        ),
      ],
    },
    { [CANCEL]: () => json(200, appointment({ status: 'CANCELLED' })) },
  );
  const screen = await openScreen();

  expect(screen.shows('Sami Gharbi')).toBe(true);
  expect(screen.shows('pour Lina Ben Ali')).toBe(true);
  expect(screen.shows('jeudi 24 décembre 2026, 15:00 – 15:20')).toBe(true);
  expect(screen.shows('Elle a peur des contrôles.')).toBe(true);
  expect(screen.allByRole('button', 'Annuler le rendez-vous avec Leila Mansour')).toHaveLength(0);

  await screen.press('Annuler le rendez-vous avec Sami Gharbi');
  expect(api.callsTo(CANCEL)).toHaveLength(0);
  await screen.press('Oui, annuler');

  expect(api.callsTo(CANCEL)).toHaveLength(1);
  expect(api.callsTo(MINE)).toHaveLength(2);
});
