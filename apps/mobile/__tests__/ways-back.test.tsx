/** Where "back" leads: the real navigation of the app, between pages emptied of what they show. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.unmock('@react-navigation/native');

import { readdirSync } from 'node:fs';
import path from 'node:path';

import { ExpoRoot, Slot, router, usePathname } from 'expo-router';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import type { ReactTestInstance } from 'react-test-renderer';

import { LeaveQuestion } from '@/components/ui/leave-question';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { openNotificationRoute } from '@/lib/notifications/routes';
import { openScreen } from '@/lib/open-screen';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const DIRECTION: AuthUser = { ...TEACHER, id: 'user-direction', role: 'SCHOOL_ADMIN' };
/** Long enough for a tab to give its place to another. */
const CHANGE_OF_TAB_MS = 500;

const PAGES_FOLDER = path.join(__dirname, '../app/(app)');
const isUnsaved = { current: false };

/** The look of the school: something may be typed there and not saved. */
const SchoolLook = () => <LeaveQuestion isUnsaved={isUnsaved.current} />;

let address = '';
function Root() {
  address = usePathname();
  return <Slot />;
}

/** The files of the app, with the real bars around pages that show nothing. */
function emptiedApp() {
  const files = readdirSync(PAGES_FOLDER, { recursive: true })
    .map((file) => String(file).replace(/\\/g, '/'))
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => file.replace(/\.tsx$/, ''));
  const contentOf = (file: string) => {
    if (path.basename(file) === '_layout') return jest.requireActual(path.join(PAGES_FOLDER, file));
    return { default: file === 'manage/settings' ? SchoolLook : () => null };
  };
  return inMemoryContext({
    _layout: { default: Root },
    ...Object.fromEntries(files.map((file) => [`(app)/${file}`, contentOf(file)])),
  });
}

async function openAppAs(user: AuthUser, at = '/dashboard'): Promise<Screen> {
  installFakeApi({ 'GET /api/notifications/unread-count': () => json(200, { count: 0 }) });
  await openSession(sessionOf(user, 'current'));
  const screen = await render(
    <WithQueries>
      <ExpoRoot context={emptiedApp()} location={at} />
    </WithQueries>,
  );
  await screen.wait(CHANGE_OF_TAB_MS);
  return screen;
}

/** Pages that are left stay mounted behind the one displayed. */
function isDisplayed(node: ReactTestInstance): boolean {
  for (let around = node.parent; around; around = around.parent) {
    if (around.props.activityState === 0) return false;
  }
  return true;
}

async function go(screen: Screen, open: () => void): Promise<void> {
  await screen.run(open);
  await screen.wait(CHANGE_OF_TAB_MS);
}

const openTab = async (screen: Screen, name: string) => {
  await screen.press(name, 'tab');
  await screen.wait(CHANGE_OF_TAB_MS);
};

const arrowsOf = (screen: Screen) => screen.allByRole('button', 'Retour').filter(isDisplayed);

/** The arrow of the bar, which the system draws when a page is behind in the same section. */
async function pressArrow(screen: Screen): Promise<void> {
  const [arrow] = arrowsOf(screen);
  const press = arrow?.props.onClick as ((event: object) => void) | undefined;
  await go(screen, () => (press ? press({ stopPropagation: () => undefined }) : router.back()));
}

beforeAll(() => i18n.changeLanguage('fr'));

beforeEach(() => {
  useFakeClock();
  isUnsaved.current = false;
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('a page opened from the first screen', () => {
  it('has an arrow that leads back to it', async () => {
    const screen = await openAppAs(PARENT);

    await go(screen, () => openScreen('/(app)/parent/schedule'));
    expect(address).toBe('/parent/schedule');
    expect(arrowsOf(screen)).toHaveLength(1);

    await pressArrow(screen);
    expect(address).toBe('/dashboard');
  });

  it('leads back to it whatever was opened before', async () => {
    const screen = await openAppAs(PARENT);
    await go(screen, () => openScreen('/(app)/parent/schedule'));
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/parent/canteen'));
    await pressArrow(screen);

    expect(address).toBe('/dashboard');
  });
});

it('a page opened by its address, as after a reload, leads to the first screen', async () => {
  const screen = await openAppAs(PARENT, '/parent/schedule');

  await pressArrow(screen);

  expect(address).toBe('/dashboard');
});

it('a page opened by a notification leads back to the list of them', async () => {
  const screen = await openAppAs(PARENT);
  await openTab(screen, 'Notifs');

  await go(screen, () => openNotificationRoute(router, '/(app)/parent/attendance'));
  expect(address).toBe('/parent/attendance');
  await pressArrow(screen);

  expect(address).toBe('/notifications');
});

it('the marks of a child lead back to the file of the child', async () => {
  const screen = await openAppAs(PARENT);
  await openTab(screen, 'Mon enfant');
  await go(screen, () => router.push('/(app)/students/42'));

  await go(screen, () => router.push('/(app)/bulletin/42'));
  expect(address).toBe('/bulletin/42');
  await pressArrow(screen);
  expect(address).toBe('/students/42');

  await pressArrow(screen);
  expect(address).toBe('/students');
});

describe('the tools', () => {
  it('lead back to their list, then to the first screen', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));

    await pressArrow(screen);
    expect(address).toBe('/manage');

    await pressArrow(screen);
    expect(address).toBe('/dashboard');
  });

  it('are found at their list, whatever was opened there before', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/manage'));
    expect(address).toBe('/manage');
    await pressArrow(screen);

    expect(address).toBe('/dashboard');
  });

  it('keep what is typed there and not saved, without a question on another page', async () => {
    isUnsaved.current = true;
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/settings'));

    await openTab(screen, 'Accueil');

    expect(address).toBe('/dashboard');
    expect(screen.shows(i18n.t('common.leaveQuestion'))).toBe(false);
    expect(screen.root.findAll(({ type }) => type === SchoolLook)).toHaveLength(1);
  });
});

it('the button of the phone leaves the app from the first screen', async () => {
  const screen = await openAppAs(PARENT);
  await openTab(screen, 'Notifs');
  expect(router.canGoBack()).toBe(true);

  await openTab(screen, 'Accueil');

  expect(address).toBe('/dashboard');
  expect(router.canGoBack()).toBe(false);
});
