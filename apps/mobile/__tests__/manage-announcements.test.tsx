/** What the direction does with the announcements of the school. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking } from 'react-native';
import ManageAnnouncementsScreen from '@/app/(app)/manage/announcements';
import type { Announcement } from '@/lib/api/announcements';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const LIST = 'GET /api/announcements';
const ONE = '/api/announcements/kermesse';
const NOW = Date.parse('2026-03-12T10:00:00.000Z');

const KERMESSE: Announcement = {
  id: 'kermesse',
  title: 'Kermesse',
  body: 'Dans la cour, à 15 h.',
  audience: 'PARENTS',
  authorId: 'user-admin',
  authorName: 'Nadia Ben Salah',
  publishAt: '2026-03-11T08:00:00.000Z',
  createdAt: '2026-03-11T08:00:00.000Z',
  updatedAt: '2026-03-11T08:00:00.000Z',
  kind: 'NEWS',
  attachmentUrl: null,
};
const PLANNED: Announcement = { ...KERMESSE, publishAt: '2026-06-01T08:00:00.000Z' };

type Routes = Parameters<typeof installFakeApi>[0];

const schoolWith = (items: Announcement[], routes: Routes = {}) =>
  installFakeApi({ [LIST]: () => json(200, { items, total: items.length }), ...routes });

const openScreen = () =>
  render(
    <WithQueries>
      <ManageAnnouncementsScreen />
    </WithQueries>,
  );

beforeEach(async () => {
  useFakeClock(NOW);
  await openSession(sessionOf({ ...PARENT, role: 'SCHOOL_ADMIN' }, 'current'));
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('publishes a new one for those chosen', async () => {
  const api = schoolWith([], { 'POST /api/announcements': () => json(201, KERMESSE) });
  const screen = await openScreen();

  await screen.press('Nouvelle annonce');
  await screen.type('Titre', ' Kermesse ');
  await screen.type('Message', 'Dans la cour, à 15 h.');
  await screen.press('Destinataires. Tout le monde');
  await screen.press('Parents');
  await screen.press('Publier');

  expect(api.callsTo('POST /api/announcements').map(({ body }) => body)).toEqual([
    { title: 'Kermesse', body: 'Dans la cour, à 15 h.', audience: 'PARENTS' },
  ]);
  expect(screen.allByRole('button', 'Publier')).toHaveLength(0);
});

it('says what is missing before sending anything', async () => {
  const api = schoolWith([]);
  const screen = await openScreen();

  await screen.press('Nouvelle annonce');
  await screen.press('Publier');

  expect(screen.shows('Donnez un titre.')).toBe(true);
  expect(screen.shows('Écrivez le message.')).toBe(true);
  expect(api.calls.filter(({ method }) => method === 'POST')).toEqual([]);
});

it('keeps the text and says why it was refused', async () => {
  const reason = 'Vous ne pouvez pas publier pour le moment.';
  schoolWith([], {
    'POST /api/announcements': () => json(403, { code: 'NOT_NOW', message: reason }),
  });
  const screen = await openScreen();

  await screen.press('Nouvelle annonce');
  await screen.type('Titre', 'Kermesse');
  await screen.type('Message', 'Un long message');
  await screen.press('Publier');

  expect(screen.byRole('alert').children.join('')).toContain(reason);
  expect(screen.field('Message').props.value).toBe('Un long message');
});

it('corrects one that is published, and says that nobody is told again', async () => {
  const api = schoolWith([KERMESSE], { [`PATCH ${ONE}`]: () => json(200, KERMESSE) });
  const screen = await openScreen();

  await screen.press('Modifier « Kermesse »');
  expect(screen.shows('ils ne recevront pas de nouvelle notification')).toBe(true);
  await screen.type('Message', 'Dans la cour, à 16 h.');
  await screen.press('Enregistrer');

  expect(api.callsTo(`PATCH ${ONE}`).map(({ body }) => body)).toEqual([
    { title: 'Kermesse', body: 'Dans la cour, à 16 h.', audience: 'PARENTS' },
  ]);
});

it('tells the planned ones apart, on the list and while they are corrected', async () => {
  schoolWith([PLANNED]);
  const screen = await openScreen();
  const itsDay = 'lundi 1 juin 2026 à 09:00';

  expect(screen.texts()).toContain(`Programmée pour le ${itsDay}`);
  await screen.press('Modifier « Kermesse »');

  expect(screen.shows(`Ses destinataires seront prévenus le ${itsDay}.`)).toBe(true);
});

it('asks before deleting one, and says when it could not', async () => {
  const api = schoolWith([KERMESSE], { [`DELETE ${ONE}`]: () => json(500, {}) });
  const screen = await openScreen();

  await screen.press('Supprimer « Kermesse »');
  expect(api.callsTo(`DELETE ${ONE}`)).toHaveLength(0);
  await screen.press('Supprimer');

  expect(api.callsTo(`DELETE ${ONE}`)).toHaveLength(1);
  expect(screen.shows("Rien n'est supprimé.")).toBe(true);
});

it('opens the document of a circular, and nothing that is not on the web', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const circular = { ...KERMESSE, kind: 'CIRCULAIRE' as const };
  schoolWith([
    { ...circular, attachmentUrl: 'https://files.example/circulaire.pdf' },
    { ...circular, id: 'trap', title: 'Piège', attachmentUrl: 'javascript:alert(1)' },
  ]);
  const screen = await openScreen();

  expect(screen.allByRole('link')).toHaveLength(1);
  await screen.press('Ouvrir le document de « Kermesse »', 'link');

  expect(openURL).toHaveBeenCalledWith('https://files.example/circulaire.pdf');
});

it('says that they could not be loaded, and tries again on demand', async () => {
  let isDown = true;
  schoolWith([], {
    [LIST]: () => (isDown ? json(403, {}) : json(200, { items: [KERMESSE], total: 1 })),
  });
  const screen = await openScreen();
  expect(screen.shows('Impossible de charger les annonces.')).toBe(true);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows('Kermesse')).toBe(true);
});
