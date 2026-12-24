/** What the school announces, for those who only read it. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking } from 'react-native';
import AnnouncementsScreen from '@/app/(app)/messages/announcements';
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

/** The API sends all of them to everyone, whatever their audience and date. */
const ALL = [
  announcement('Sortie annulée demain'),
  announcement('Réunion des parents', { audience: 'PARENTS' }),
  announcement('Conseil de classe', { audience: 'TEACHERS' }),
  announcement('Planning du ménage', { audience: 'STAFF' }),
  announcement('Fête de fin d’année', { publishAt: '2026-06-01T08:00:00.000Z' }),
];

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

it.each<[UserRole, string[]]>([
  ['PARENT', ['Sortie annulée demain', 'Réunion des parents']],
  ['TEACHER', ['Sortie annulée demain', 'Conseil de classe']],
  ['STAFF', ['Sortie annulée demain', 'Planning du ménage']],
  [
    'SCHOOL_ADMIN',
    ['Sortie annulée demain', 'Réunion des parents', 'Conseil de classe', 'Planning du ménage'],
  ],
])('shows a %s the announcements made to them, once published', async (role, titles) => {
  installFakeApi({ [LIST]: () => json(200, { items: ALL, total: ALL.length }) });

  const screen = await openAs(role);

  expect(screen.allByRole('header').map((header) => header.children[0])).toEqual(titles);
  expect(screen.shows('Texte complet : Sortie annulée demain')).toBe(true);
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
  const forTeachers = announcement('Conseil de classe', { audience: 'TEACHERS' });
  installFakeApi({ [LIST]: () => json(200, { items: [forTeachers], total: 1 }) });

  const screen = await openAs('PARENT');

  expect(screen.shows('Aucune annonce')).toBe(true);
});

it('says that they could not be loaded, and tries again on demand', async () => {
  let isDown = true;
  installFakeApi({
    [LIST]: () => (isDown ? json(403, {}) : json(200, { items: ALL, total: ALL.length })),
  });
  const screen = await openAs('PARENT');
  expect(screen.shows('Impossible de charger les annonces.')).toBe(true);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows('Sortie annulée demain')).toBe(true);
});
