/** Where "back" leads: the real navigation of the app, between pages emptied of what they show. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.unmock('@react-navigation/native');

import { readdirSync } from 'node:fs';
import path from 'node:path';

import { ExpoRoot, Slot, router, useLocalSearchParams, usePathname } from 'expo-router';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { LeaveQuestion } from '@/components/ui/leave-question';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { openNotificationRoute } from '@/lib/notifications/routes';
import { useOpenScreen } from '@/lib/open-screen';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const DIRECTION: AuthUser = { ...TEACHER, id: 'user-direction', role: 'SCHOOL_ADMIN' };
/** Long enough for a tab to give its place to another. */
const CHANGE_OF_TAB_MS = 500;
/** Longer than anybody waits for what is being saved. */
const LONG_WAIT_MS = 5_000;

const PAGES_FOLDER = path.join(__dirname, '../app/(app)');
const work = { isUnsaved: false, isSaving: false };

let openScreen: ReturnType<typeof useOpenScreen>;
function FirstScreen() {
  openScreen = useOpenScreen();
  return null;
}

/** The look of the school: something may be typed there and not saved. */
const SchoolLook = () => <LeaveQuestion {...work} />;

/** What is chosen and typed in a tool goes with its page. */
const transportOpened = jest.fn();
function Transport() {
  useEffect(() => void transportOpened(), []);
  return null;
}

let marksOf: string | undefined;
function Marks() {
  marksOf = useLocalSearchParams<{ id: string }>().id;
  return null;
}

const CONTENTS: Record<string, () => ReactNode> = {
  dashboard: FirstScreen,
  'manage/settings': SchoolLook,
  'manage/transport': Transport,
  'bulletin/[id]': Marks,
};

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
    return { default: CONTENTS[file] ?? (() => null) };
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

/** A browser keeps the pages that were left, transparent, below the one displayed. */
function isOutOfReach(node: ReactTestInstance): boolean {
  for (let around = node.parent; around; around = around.parent) {
    const style: object = StyleSheet.flatten(around.props.style as ViewStyle) ?? {};
    if ('visibility' in style && style.visibility === 'hidden') return true;
  }
  return false;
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
  Object.assign(work, { isUnsaved: false, isSaving: false });
  transportOpened.mockClear();
});

afterEach(async () => {
  jest.restoreAllMocks();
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

it('a page returned to after signing in has the first screen behind it, and nothing more', async () => {
  const screen = await openAppAs(PARENT, '/messages/42');
  expect(router.canGoBack()).toBe(true);

  await go(screen, () => router.back());
  await go(screen, () => router.back());

  expect(address).toBe('/dashboard');
  expect(router.canGoBack()).toBe(false);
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
  expect(arrowsOf(screen)).toHaveLength(1);
  await pressArrow(screen);
  expect(address).toBe('/students/42');

  await pressArrow(screen);
  expect(address).toBe('/students');
});

it('the marks of a child do not lead back to those of another', async () => {
  const screen = await openAppAs(PARENT);
  await openTab(screen, 'Mon enfant');
  await go(screen, () => router.push('/(app)/students/42'));
  await go(screen, () => router.push('/(app)/bulletin/42'));
  await pressArrow(screen);
  await pressArrow(screen);

  await go(screen, () => router.push('/(app)/students/43'));
  await go(screen, () => router.push('/(app)/bulletin/43'));
  expect(marksOf).toBe('43');
  await pressArrow(screen);

  expect(address).toBe('/students/43');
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

  it('are found as they were left by whoever goes back to them', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));
    await openTab(screen, 'Messages');

    await go(screen, () => router.back());

    expect(address).toBe('/manage/transport');
    expect(transportOpened).toHaveBeenCalledTimes(1);
  });

  it('are found as they were left when the first screen opens the same one', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/manage/transport'));
    expect(transportOpened).toHaveBeenCalledTimes(1);

    await pressArrow(screen);
    expect(address).toBe('/manage');
  });

  it('do not lead to one another, even when two pages were changed at once', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));
    await screen.press('Messages', 'tab');
    await openTab(screen, 'Notifs');
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/manage/canteen'));
    await pressArrow(screen);
    expect(address).toBe('/manage');

    await pressArrow(screen);
    expect(address).toBe('/dashboard');
  });

  it('have their list behind them when a notification opens one', async () => {
    const screen = await openAppAs(DIRECTION);
    await openTab(screen, 'Notifs');

    await go(screen, () => openNotificationRoute(router, '/(app)/manage/hr?tab=leaves'));
    expect(address).toBe('/manage/hr');
    await pressArrow(screen);
    expect(address).toBe('/manage');

    await pressArrow(screen);
    expect(address).toBe('/notifications');
  });

  it('keep what is typed there and not saved, without a question on another page', async () => {
    work.isUnsaved = true;
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/settings'));

    await openTab(screen, 'Accueil');

    expect(address).toBe('/dashboard');
    expect(screen.shows(i18n.t('common.leaveQuestion'))).toBe(false);
    expect(screen.root.findAll(({ type }) => type === SchoolLook)).toHaveLength(1);
  });

  it('ask nothing over the page that somebody opened instead of waiting for them', async () => {
    Object.assign(work, { isUnsaved: true, isSaving: true });
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/settings'));
    await pressArrow(screen);
    expect(address).toBe('/manage/settings');

    await openTab(screen, 'Messages');
    await screen.wait(LONG_WAIT_MS);

    expect(screen.shows(i18n.t('common.leaveQuestion'))).toBe(false);
  });

  it('keep it also when the first screen opens another one, which leads back to it', async () => {
    work.isUnsaved = true;
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/settings'));
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/manage/transport'));
    expect(address).toBe('/manage/transport');
    await pressArrow(screen);

    expect(address).toBe('/manage/settings');
    expect(screen.root.findAll(({ type }) => type === SchoolLook)).toHaveLength(1);
  });
});

it('a page that was left is out of reach of the keyboard, in a browser', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const screen = await openAppAs(PARENT);
  await go(screen, () => openScreen('/(app)/parent/schedule'));
  const [arrow] = screen.allByRole('button', 'Retour');
  expect(isOutOfReach(arrow!)).toBe(false);

  await openTab(screen, 'Mon enfant');

  expect(isOutOfReach(arrow!)).toBe(true);
  expect(isOutOfReach(screen.root.findByType(FirstScreen))).toBe(true);
});

it('the button of the phone leaves the app from the first screen', async () => {
  const screen = await openAppAs(PARENT);
  await openTab(screen, 'Notifs');
  expect(router.canGoBack()).toBe(true);

  await openTab(screen, 'Accueil');

  expect(address).toBe('/dashboard');
  expect(router.canGoBack()).toBe(false);
});
