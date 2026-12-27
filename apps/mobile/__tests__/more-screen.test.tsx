/** « Plus »: the tools of the person, then the pages of theirs that their bar has no room for. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageHubScreen from '@/app/(app)/manage/index';
import { endSession, openSession } from '@/lib/auth/session';
import type { TenantType, UserRole } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

async function openMore(role: UserRole, type: TenantType = 'PRIMARY_SCHOOL', unread = 0) {
  installFakeApi({ 'GET /api/notifications/unread-count': () => json(200, { count: unread }) });
  await openSession({ ...sessionOf({ ...TEACHER, role }, 'more'), tenant: { ...SCHOOL, type } });
  visit('/manage');
  return render(
    <WithQueries>
      <ManageHubScreen />
    </WithQueries>,
  );
}

const titlesOf = (screen: Screen) =>
  screen.allByRole('header').map(({ children }) => children.join(''));
const rowsOf = (screen: Screen) =>
  screen.allByRole('button').map(({ props }) => props.accessibilityLabel as string);

beforeAll(() => i18n.changeLanguage('fr'));
afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
});

describe('« Plus », for those whose tab it is', () => {
  it('writes its title in the page, as every screen of a tab does', async () => {
    const screen = await openMore('TEACHER');

    expect(titlesOf(screen)[0]).toBe('Mes outils');
    expect(screen.shows('Tout ce que vous pouvez faire depuis votre téléphone.')).toBe(true);
  });

  it('lists the notifications and the profile of a teacher after their tools', async () => {
    const screen = await openMore('TEACHER');

    expect(titlesOf(screen).at(-1)).toBe('Mon compte');
    expect(rowsOf(screen).slice(-2)).toEqual(['Notifications', 'Profil']);
  });

  it('opens the page that is touched', async () => {
    const screen = await openMore('TEACHER');

    await screen.press('Profil');

    expect(router.push).toHaveBeenCalledWith('/(app)/profile', expect.anything());
  });

  it('says on the row of the notifications how many wait to be read', async () => {
    const screen = await openMore('TEACHER', 'PRIMARY_SCHOOL', 4);

    expect(rowsOf(screen)).toContain('Notifications, 4 non lues');
  });

  it('gives the direction the roll call and the marks among its tools, then its profile', async () => {
    const screen = await openMore('SCHOOL_ADMIN');

    expect(titlesOf(screen)[0]).toBe('Gestion');
    expect(rowsOf(screen)).toEqual(
      expect.arrayContaining(['Absences et présences', 'Notes et devoirs']),
    );
    // The bell of the direction is in its bar.
    expect(rowsOf(screen).at(-1)).toBe('Profil');
    expect(rowsOf(screen)).not.toContain('Notifications');
  });

  it('gives the direction of a nursery its journal, and no marks', async () => {
    const screen = await openMore('SCHOOL_ADMIN', 'KINDERGARTEN');

    expect(rowsOf(screen)).toEqual(expect.arrayContaining(['Absences et présences', 'Journal']));
    expect(rowsOf(screen)).not.toContain('Notes et devoirs');
  });

  it('is written in Arabic to the last row', async () => {
    await i18n.changeLanguage('ar');

    const screen = await openMore('TEACHER');

    expect(latinWordsOn(screen)).toEqual([]);
    expect(titlesOf(screen).at(-1)).toBe('الحساب');
  });
});

describe('the tools of the staff, whose bar shows everything of theirs', () => {
  it('leave their title to the bar that leads back, and list no other page', async () => {
    const screen = await openMore('STAFF');

    expect(titlesOf(screen)).not.toContain('Mes outils');
    expect(titlesOf(screen)).not.toContain('Mon compte');
    expect(rowsOf(screen)).not.toContain('Profil');
    expect(screen.shows('Tout ce que vous pouvez faire depuis votre téléphone.')).toBe(true);
  });
});
