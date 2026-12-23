/** The dates of the school, as a parent reads them on their phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { RefreshControl } from 'react-native';

import ParentCalendarScreen from '@/app/(app)/parent/calendar';
import { WrittenText } from '@/components/ui/written-text';
import type { CalendarEvent } from '@/lib/api/calendar';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const CALENDAR = 'GET /api/calendar';
const NOW = Date.parse('2026-12-23T08:00:00.000Z');

function event(data: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'holidays',
    title: "Vacances d'hiver",
    type: 'VACATION',
    startDate: '2026-12-21T00:00:00.000Z',
    endDate: '2027-01-03T00:00:00.000Z',
    notes: null,
    ...data,
  };
}

const PHOTO = event({
  id: 'photo',
  title: 'Photo de classe',
  type: 'EVENT',
  startDate: '2026-10-05T00:00:00.000Z',
  endDate: '2026-10-05T00:00:00.000Z',
});
const EXAMS = event({
  id: 'exams',
  title: 'Examens du trimestre',
  type: 'EXAM',
  startDate: '2027-02-08T00:00:00.000Z',
  endDate: '2027-02-08T00:00:00.000Z',
});

const openScreen = () =>
  render(
    <WithQueries>
      <ParentCalendarScreen />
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

it('opens on what is going on and what comes next, and folds what is over', async () => {
  installFakeApi({ [CALENDAR]: () => json(200, [PHOTO, event(), EXAMS]) });
  const screen = await openScreen();

  expect(screen.texts().filter((text) => /Vacances d'hiver|Examens|Photo/.test(text))).toEqual([
    "Vacances d'hiver",
    'Examens du trimestre',
  ]);

  const past = () => screen.byRole('button', '1 événement passé').props.accessibilityState;
  expect(past()).toMatchObject({ expanded: false });
  await screen.press('1 événement passé');
  expect(screen.shows('Photo de classe')).toBe(true);
  expect(past()).toMatchObject({ expanded: true });
  await screen.press('1 événement passé');
  expect(screen.shows('Photo de classe')).toBe(false);
});

it('says the days of the school, whatever the time zone of the phone', async () => {
  installFakeApi({ [CALENDAR]: () => json(200, [event(), EXAMS]) });
  const screen = await openScreen();

  expect(screen.shows('Du 21 décembre 2026 au 3 janvier 2027')).toBe(true);
  expect(screen.shows('8 février 2027')).toBe(true);
});

it('unfolds the past by itself when nothing is left to come', async () => {
  installFakeApi({ [CALENDAR]: () => json(200, [PHOTO]) });
  const screen = await openScreen();

  expect(screen.shows('Photo de classe')).toBe(true);
});

it('gives the whole of a long note', async () => {
  const notes = `${'Chaque élève apporte son cahier. '.repeat(20)}Retour à 16 h.`;
  installFakeApi({ [CALENDAR]: () => json(200, [event({ notes })]) });
  const screen = await openScreen();

  // The one place for what people write: each paragraph runs in the direction of its language.
  expect(screen.root.findByType(WrittenText).props.children).toBe(notes);
  expect(screen.root.findAll(({ props }) => Boolean(props.numberOfLines))).toHaveLength(0);
});

it('reads the calendar again when it is pulled down', async () => {
  let events = [event()];
  installFakeApi({ [CALENDAR]: () => json(200, events) });
  const screen = await openScreen();
  events = [event(), EXAMS];

  const { onRefresh } = screen.root.findByType(RefreshControl).props as { onRefresh: () => void };
  await screen.run(onRefresh);

  expect(screen.shows('Examens du trimestre')).toBe(true);
});

it('offers to try again when the calendar could not be read', async () => {
  installFakeApi({
    [CALENDAR]: (_, nth) => (nth <= 3 ? json(503, { code: 'UNAVAILABLE' }) : json(200, [event()])),
  });
  const screen = await openScreen();
  await screen.wait(10_000);

  expect(screen.shows('Impossible de charger le calendrier.')).toBe(true);
  expect(screen.shows('Aucun événement')).toBe(false);
  await screen.press('Réessayer');
  await screen.wait(10_000);
  expect(screen.shows("Vacances d'hiver")).toBe(true);
});
