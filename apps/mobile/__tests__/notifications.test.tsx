/** The list of notifications, read and unread. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { RefreshControl } from 'react-native';
import NotificationsScreen from '@/app/(app)/notifications';
import { useUnreadCount, type AppNotification } from '@/lib/api/notifications';
import { endSession, openSession } from '@/lib/auth/session';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const LIST = 'GET /api/notifications';
const COUNT = 'GET /api/notifications/unread-count';
const NOW = Date.parse('2026-03-12T10:00:00.000Z');
const AN_HOUR_AGO = '2026-03-12T09:00:00.000Z';
const BADGE_PERIOD_MS = 30_000;

const INVOICE: AppNotification = {
  id: 'n-invoice',
  type: 'INVOICE',
  title: 'Nouvelle facture',
  body: "Nouvelle facture d'un montant de 300 TND pour Lina Gharbi, à régler avant la fin du mois.",
  readAt: null,
  createdAt: AN_HOUR_AGO,
  destination: { mobile: '/(app)/parent/payments' },
};

const ABSENCE: AppNotification = {
  id: 'n-absence',
  type: 'ATTENDANCE',
  title: 'Absence signalée',
  body: 'Lina Gharbi a été absente le 11 mars 2026.',
  readAt: AN_HOUR_AGO,
  createdAt: AN_HOUR_AGO,
  // The row does not say enough: nothing to open.
  destination: null,
};

const older = (index: number): AppNotification => ({
  ...ABSENCE,
  id: `n-older-${index}`,
  title: `Notification ${index}`,
});

let stored: AppNotification[];

function listOf({ query }: ApiCall): Response {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const matching = query.unreadOnly === 'true' ? stored.filter((n) => !n.readAt) : stored;
  return json(200, {
    items: matching.slice((page - 1) * limit, page * limit),
    total: matching.length,
    unreadCount: stored.filter((n) => !n.readAt).length,
  });
}

function markAsRead(shouldMark: (n: AppNotification) => boolean): Response {
  stored = stored.map((n) => (shouldMark(n) ? { ...n, readAt: new Date(NOW).toISOString() } : n));
  return empty(204);
}

const openInbox = () =>
  render(
    <WithQueries>
      <NotificationsScreen />
    </WithQueries>,
  );

let api: FakeApi;

beforeEach(async () => {
  useFakeClock(NOW);
  stored = [INVOICE, ABSENCE];
  api = installFakeApi({
    [LIST]: listOf,
    [COUNT]: () => json(200, { count: stored.filter((n) => !n.readAt).length }),
    'POST /api/notifications/n-invoice/read': () => markAsRead((n) => n.id === INVOICE.id),
    'POST /api/notifications/read-all': () => markAsRead(() => true),
  });
  await openSession(sessionOf(PARENT, 'current'));
  visit('/notifications');
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('lists what was already read, not only what is new', async () => {
  const screen = await openInbox();

  expect(screen.shows('Nouvelle facture')).toBe(true);
  expect(screen.shows('Absence signalée')).toBe(true);
});

it('opens the screen a notification is about and keeps it in the list, marked as read', async () => {
  const screen = await openInbox();

  await screen.press(`Non lue. Nouvelle facture. ${INVOICE.body} 10:00`);

  expect(router.navigate).toHaveBeenCalledWith('/(app)/parent/payments', { withAnchor: false });
  expect(screen.byRole('button', `Nouvelle facture. ${INVOICE.body} 10:00`)).toBeDefined();
});

it('leads a teacher to the appointments they manage', async () => {
  const request: AppNotification = {
    ...INVOICE,
    type: 'APPOINTMENT',
    title: 'Rendez-vous demandé',
    body: 'Sami Gharbi demande un rendez-vous.',
    destination: { mobile: '/(app)/manage/appointments' },
  };
  stored = [request];
  await openSession(sessionOf({ ...PARENT, role: 'TEACHER' }, 'current'));
  const screen = await openInbox();

  await screen.press(`Non lue. Rendez-vous demandé. ${request.body} 10:00`);

  expect(router.navigate).toHaveBeenCalledWith('/(app)/manage/appointments', { withAnchor: true });
});

it('says the day once, above the notifications of that day, and the hour on each of them', async () => {
  stored = [INVOICE, { ...ABSENCE, createdAt: '2026-03-10T15:30:00.000Z' }];
  const screen = await openInbox();

  expect(screen.allByRole('header').map((header) => header.children.join(''))).toEqual(
    expect.arrayContaining(["Aujourd'hui", 'Mardi 10 mars']),
  );
  expect(screen.texts()).toEqual(expect.arrayContaining(['10:00', '16:30']));
  expect(screen.texts().join(' ')).not.toContain('Il y a');
});

it('does not pretend that a notification with nothing to open is a button', async () => {
  const screen = await openInbox();

  expect(screen.allByRole('button').map((b) => b.props.accessibilityLabel)).not.toContain(
    `Absence signalée. ${ABSENCE.body} 10:00`,
  );
});

it('shows the whole text of a notification', async () => {
  const screen = await openInbox();

  const body = screen.root.findAll((n) => n.props.children === INVOICE.body);
  expect(body.length).toBeGreaterThan(0);
  expect(body.every((n) => n.props.numberOfLines === undefined)).toBe(true);
});

it('marks everything as read without emptying the list', async () => {
  const screen = await openInbox();

  await screen.press('Tout marquer comme lu');

  expect(api.callsTo('POST /api/notifications/read-all')).toHaveLength(1);
  expect(screen.shows('Nouvelle facture')).toBe(true);
  expect(screen.allByRole('button', 'Tout marquer comme lu')).toHaveLength(0);
});

it('says that the notifications could not be marked as read', async () => {
  installFakeApi({ [LIST]: listOf, 'POST /api/notifications/read-all': () => json(503, {}) });
  const screen = await openInbox();

  await screen.press('Tout marquer comme lu');

  expect(screen.byRole('alert').props.children).toBe(
    'Le serveur ne répond pas correctement. Réessayez dans quelques instants.',
  );
  expect(screen.allByRole('button', 'Tout marquer comme lu')).toHaveLength(1);
});

it('gives access to the oldest notifications', async () => {
  stored = Array.from({ length: 45 }, (_, index) => older(index));
  const screen = await openInbox();
  expect(screen.shows('Notification 44')).toBe(false);

  await screen.press('Afficher les plus anciennes');

  expect(screen.shows('Notification 0')).toBe(true);
  expect(screen.shows('Notification 44')).toBe(true);
  expect(screen.allByRole('button', 'Afficher les plus anciennes')).toHaveLength(0);
});

it('says that the oldest notifications did not come, and gives them on a second try', async () => {
  stored = Array.from({ length: 45 }, (_, index) => older(index));
  let isDown = true;
  installFakeApi({
    [LIST]: (call) => (isDown && call.query.page === '2' ? json(403, {}) : listOf(call)),
  });
  const screen = await openInbox();

  await screen.press('Afficher les plus anciennes');
  expect(screen.shows('Impossible de charger les plus anciennes.')).toBe(true);
  expect(screen.shows('Notification 0')).toBe(true);

  isDown = false;
  await screen.press('Afficher les plus anciennes');
  expect(screen.shows('Notification 44')).toBe(true);
  expect(screen.allByRole('alert')).toHaveLength(0);
});

it('shows a new notification as soon as the badge announces it', async () => {
  function Badge() {
    useUnreadCount();
    return null;
  }
  const screen = await render(
    <WithQueries>
      <>
        <Badge />
        <NotificationsScreen />
      </>
    </WithQueries>,
  );

  stored = [{ ...INVOICE, id: 'n-new', title: 'Rappel de paiement' }, ...stored];
  await screen.wait(BADGE_PERIOD_MS);

  expect(screen.shows('Rappel de paiement')).toBe(true);
});

it('reloads when pulled down', async () => {
  const screen = await openInbox();
  stored = [{ ...INVOICE, id: 'n-new', title: 'Rappel de paiement' }, ...stored];

  const { onRefresh } = screen.root.findByType(RefreshControl).props as { onRefresh: () => void };
  await screen.run(onRefresh);

  expect(screen.shows('Rappel de paiement')).toBe(true);
});

it('says that the list could not be loaded, and tries again on demand', async () => {
  let isDown = true;
  installFakeApi({ [LIST]: (call) => (isDown ? json(403, {}) : listOf(call)) });
  const screen = await openInbox();
  expect(screen.shows('Impossible de charger les notifications.')).toBe(true);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows('Nouvelle facture')).toBe(true);
});

it('says that there is nothing yet', async () => {
  stored = [];
  const screen = await openInbox();

  expect(screen.shows('Aucune notification')).toBe(true);
});
