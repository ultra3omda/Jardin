/** What the school announces, for those who only read it. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking } from 'react-native';
import AnnouncementsScreen from '@/app/(app)/messages/announcements';
import { WrittenText } from '@/components/ui/written-text';
import type { Announcement } from '@/lib/api/announcements';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const LIST = 'GET /api/announcements';
const NOW = Date.parse('2026-03-12T10:00:00.000Z');

const announcement = (title: string, change: Partial<Announcement> = {}): Announcement => ({
  id: title,
  title,
  body: `Texte complet : ${title}`,
  audience: 'ALL',
  authorId: 'user-admin',
  authorName: 'Nadia Ben Salah',
  publishAt: '2026-03-11T08:00:00.000Z',
  createdAt: '2026-03-11T08:00:00.000Z',
  updatedAt: '2026-03-11T08:00:00.000Z',
  kind: 'NEWS',
  ...change,
});

/** What the API lets a parent read: made for them, and published. */
const FOR_PARENTS = [
  announcement('Sortie annulée demain'),
  announcement('Réunion des parents', { audience: 'PARENTS' }),
];
const PLANNED = announcement('Fête de fin d’année', { publishAt: '2026-06-01T08:00:00.000Z' });

const openAs = async (role: UserRole) => {
  await openSession(sessionOf({ ...PARENT, role }, 'current'));
  return render(
    <WithQueries>
      <AnnouncementsScreen />
    </WithQueries>,
  );
};

beforeEach(() => {
  useFakeClock(NOW);
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('shows in full what the API lets this person read', async () => {
  installFakeApi({ [LIST]: () => json(200, { items: FOR_PARENTS, total: 2 }) });

  const screen = await openAs('PARENT');

  expect(screen.allByRole('header').map((header) => header.children[0])).toEqual([
    'Sortie annulée demain',
    'Réunion des parents',
  ]);
  expect(screen.shows('Texte complet : Sortie annulée demain')).toBe(true);
  expect(screen.shows('11 mars 2026')).toBe(true);
  expect(screen.shows('Nadia Ben Salah')).toBe(true);
  // For whom it is matters to those who write them.
  expect(screen.shows('Destinataires')).toBe(false);
});

it('lets a text in two languages run both ways', async () => {
  const body = 'Départ à 8 h.\nالانطلاق على الساعة 8.';
  const items = [announcement('Sortie', { body })];
  installFakeApi({ [LIST]: () => json(200, { items, total: 1 }) });

  const screen = await openAs('PARENT');

  expect(screen.root.findByType(WrittenText).props.children).toBe(body);
});

it('says to the direction what is not published yet, when it will be and for whom', async () => {
  installFakeApi({ [LIST]: () => json(200, { items: [PLANNED, ...FOR_PARENTS], total: 3 }) });

  const screen = await openAs('SCHOOL_ADMIN');

  expect(screen.texts()).toContain('Programmée pour le lundi 1 juin 2026 à 09:00');
  expect(screen.texts().filter((text) => text.startsWith('Programmée'))).toHaveLength(1);
  expect(screen.texts()).toEqual(
    expect.arrayContaining(['Destinataires : Tous', 'Destinataires : Parents', '11 mars 2026']),
  );
});

it('gives the older ones on demand', async () => {
  const api = installFakeApi({
    [LIST]: ({ query }) =>
      json(200, { items: [announcement(`Annonce de la page ${query.page}`)], total: 30 }),
  });
  const screen = await openAs('PARENT');
  expect(screen.shows('Annonce de la page 2')).toBe(false);

  await screen.press('Afficher la suite');

  expect(screen.shows('Annonce de la page 1')).toBe(true);
  expect(screen.shows('Annonce de la page 2')).toBe(true);
  expect(api.callsTo(LIST)).toHaveLength(2);
});

it('opens the document attached to a circular', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const circular = announcement('Calendrier', {
    kind: 'CIRCULAIRE',
    attachmentUrl: 'https://files.example/circulaire.pdf',
  });
  installFakeApi({ [LIST]: () => json(200, { items: [circular], total: 1 }) });
  const screen = await openAs('PARENT');

  await screen.press('Ouvrir le document de « Calendrier »', 'link');

  expect(openURL).toHaveBeenCalledWith('https://files.example/circulaire.pdf');
});

it('ignores a document whose address is not a web page', async () => {
  const trap = announcement('Calendrier', { attachmentUrl: 'javascript:alert(1)' });
  installFakeApi({ [LIST]: () => json(200, { items: [trap], total: 1 }) });

  const screen = await openAs('PARENT');

  expect(screen.shows('Calendrier')).toBe(true);
  expect(screen.allByRole('link')).toHaveLength(0);
});

it('says that there is none for this person', async () => {
  installFakeApi({ [LIST]: () => json(200, { items: [], total: 0 }) });

  const screen = await openAs('PARENT');

  expect(screen.shows('Aucune annonce')).toBe(true);
});

it('says that they could not be loaded, and tries again on demand', async () => {
  let isDown = true;
  installFakeApi({
    [LIST]: () => (isDown ? json(403, {}) : json(200, { items: FOR_PARENTS, total: 2 })),
  });
  const screen = await openAs('PARENT');
  expect(screen.shows('Impossible de charger les annonces.')).toBe(true);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows('Sortie annulée demain')).toBe(true);
});
