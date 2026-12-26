/** Where "back" leads: the real navigation of the app, between pages emptied of what they show. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.unmock('@react-navigation/native');

import { readdirSync } from 'node:fs';
import path from 'node:path';

import { ExpoRoot, Slot, router, useLocalSearchParams, usePathname, type Href } from 'expo-router';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import ManageHubScreen from '@/app/(app)/manage/index';
import { FeesToInvoice } from '@/components/billing/fees-to-invoice';
import { UnpaidNews } from '@/components/billing/unpaid-news';
import { UnpaidOfOnePupil } from '@/components/billing/unpaid-of-one-pupil';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { openAfterLogin } from '@/lib/auth/return-path';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { useOpenNotification } from '@/lib/notifications/routes';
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
let openNotification: ReturnType<typeof useOpenNotification>;
function FirstScreen() {
  openScreen = useOpenScreen();
  openNotification = useOpenNotification();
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

/** A new invoice, for a pupil who has an instalment to invoice. */
const Invoices = () => <FeesToInvoice studentId="42" onLeave={() => undefined} />;
const TO_INVOICE = { studentName: 'Nour', amount: 80, invoiceId: null };

/** What one pupil owes, or everybody, and whom the reminders did not get to. */
let unpaidOf: string | undefined;
function Unpaid() {
  unpaidOf = useLocalSearchParams<{ student?: string }>().student;
  return (
    <>
      <UnpaidOfOnePupil />
      <UnpaidNews
        news={{
          isDone: false,
          lines: [],
          toSeeTo: [{ text: '', pupils: [{ id: '42', name: 'Nour' }] }],
        }}
      />
    </>
  );
}

let marksOf: string | undefined;
function Marks() {
  marksOf = useLocalSearchParams<{ id: string }>().id;
  return null;
}

const CONTENTS: Record<string, () => ReactNode> = {
  dashboard: FirstScreen,
  'manage/finance': Invoices,
  'manage/index': ManageHubScreen,
  'manage/settings': SchoolLook,
  'manage/transport': Transport,
  'manage/unpaid': Unpaid,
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
    '(auth)/login': { default: () => null },
    ...Object.fromEntries(files.map((file) => [`(app)/${file}`, contentOf(file)])),
  });
}

async function openAppAs(user: AuthUser, at = '/dashboard'): Promise<Screen> {
  installFakeApi({
    'GET /api/notifications/unread-count': () => json(200, { count: 0 }),
    'GET /api/billing/unpaid': ({ query }) => json(200, query.when ? [] : [TO_INVOICE]),
  });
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

  await go(screen, () => openNotification('/(app)/parent/attendance'));
  expect(address).toBe('/parent/attendance');
  await pressArrow(screen);

  expect(address).toBe('/notifications');
});

// A parent opens the files of their children from a shortcut of the first screen.
const CHILDREN = '/(app)/students';

it('the marks of a child lead back to the file of the child', async () => {
  const screen = await openAppAs(PARENT);
  await go(screen, () => openScreen(CHILDREN));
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
  await go(screen, () => openScreen(CHILDREN));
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

it('the page of a pupil whose parents nothing gets to has the list of pupils behind it', async () => {
  const screen = await openAppAs(DIRECTION);
  await go(screen, () => openScreen('/(app)/manage/unpaid'));

  await screen.press('Nour', 'link');
  await screen.wait(CHANGE_OF_TAB_MS);
  expect(address).toBe('/students/42');

  await pressArrow(screen);
  expect(address).toBe('/students');
  await go(screen, () => router.back());
  expect(address).toBe('/manage/unpaid');
});

it('what a pupil has to invoice is found from the form of an invoice, then what everybody owes', async () => {
  const screen = await openAppAs(DIRECTION);
  await go(screen, () => openScreen('/(app)/manage/finance'));

  await screen.press('Impayés', 'link');
  await screen.wait(CHANGE_OF_TAB_MS);
  expect({ address, unpaidOf }).toEqual({ address: '/manage/unpaid', unpaidOf: '42' });
  await screen.press('Tout afficher');
  expect({ address, unpaidOf }).toEqual({ address: '/manage/unpaid', unpaidOf: undefined });

  await pressArrow(screen);
  expect(address).toBe('/manage/finance');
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

    await go(screen, () => openNotification('/(app)/manage/hr?tab=leaves'));
    expect(address).toBe('/manage/hr');
    await pressArrow(screen);
    expect(address).toBe('/manage');

    await pressArrow(screen);
    expect(address).toBe('/notifications');
  });

  it('do not lead from a notification to the one that was left open', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));
    await openTab(screen, 'Notifs');

    await go(screen, () => openNotification('/(app)/manage/hr?tab=leaves'));
    await pressArrow(screen);

    expect(address).toBe('/manage');
  });

  it('lead back to the one somebody was in when they touched a notification', async () => {
    const screen = await openAppAs(DIRECTION);
    await go(screen, () => openScreen('/(app)/manage/transport'));

    await go(screen, () => openNotification('/(app)/manage/hr?tab=leaves'));
    expect(address).toBe('/manage/hr');
    await pressArrow(screen);

    expect(address).toBe('/manage/transport');
    expect(transportOpened).toHaveBeenCalledTimes(1);
  });

  it('do not lead to the one that was opened by its address, as after a reload', async () => {
    const screen = await openAppAs(DIRECTION, '/manage/hr');
    await openTab(screen, 'Accueil');

    await go(screen, () => openScreen('/(app)/manage/transport'));
    expect(address).toBe('/manage/transport');
    await pressArrow(screen);

    expect(address).toBe('/manage');
  });

  const openTool = async (screen: Screen, tool: string) => {
    await go(screen, () => openScreen('/(app)/manage'));
    await screen.press(tool);
    await screen.wait(CHANGE_OF_TAB_MS);
  };

  it('are left for their list, once, when they were opened from it', async () => {
    const screen = await openAppAs(DIRECTION);
    await openTool(screen, 'Transport');
    expect(address).toBe('/manage/transport');

    await pressArrow(screen);
    expect(address).toBe('/manage');

    await pressArrow(screen);
    expect(address).toBe('/dashboard');
  });

  it.each([
    ['Élèves', '/students', '/students/42'],
    ['Notes et devoirs', '/pedagogy', '/pedagogy/evaluations'],
  ])('open « %s » at its list, whatever was left open there', async (tool, list, page) => {
    const screen = await openAppAs(TEACHER);
    await openTool(screen, tool);
    await go(screen, () => router.push(`/(app)${page}` as Href));
    expect(address).toBe(page);
    await openTab(screen, 'Accueil');

    await openTool(screen, tool);
    expect(address).toBe(list);
    await go(screen, () => router.back());

    expect(address).toBe('/manage');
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

  describe('opened after one where something is not saved', () => {
    async function openTransportAfterIt(): Promise<Screen> {
      work.isUnsaved = true;
      const screen = await openAppAs(DIRECTION);
      await go(screen, () => openScreen('/(app)/manage/settings'));
      await openTab(screen, 'Accueil');
      await go(screen, () => openScreen('/(app)/manage/transport'));
      return screen;
    }
    const pagesHeld = (screen: Screen) =>
      screen.root.findAll(({ type }) => type === SchoolLook).length;

    it('lead back to it', async () => {
      const screen = await openTransportAfterIt();
      expect(address).toBe('/manage/transport');

      await pressArrow(screen);

      expect(address).toBe('/manage/settings');
      expect(pagesHeld(screen)).toBe(1);
    });

    it('do not pile up over it', async () => {
      const screen = await openTransportAfterIt();
      await openTab(screen, 'Accueil');

      await go(screen, () => openScreen('/(app)/manage/canteen'));
      expect(address).toBe('/manage/canteen');
      await pressArrow(screen);

      expect(address).toBe('/manage/settings');
    });

    it('give their place back to it when it is asked for', async () => {
      const screen = await openTransportAfterIt();
      await openTab(screen, 'Accueil');

      await go(screen, () => openScreen('/(app)/manage/settings'));

      expect(address).toBe('/manage/settings');
      expect(pagesHeld(screen)).toBe(1);
    });
  });
});

describe('a page that asked for a sign-in', () => {
  it.each([
    ['/manage/hr', '/manage'],
    ['/classes/schedule', '/classes'],
    ['/messages/12', '/messages'],
    ['/students/edit/42', '/students'],
  ])('%s leads to the list of its section, then to the first screen', async (page, list) => {
    const screen = await openAppAs(DIRECTION, '/login');

    await go(screen, () => openAfterLogin(page, 'SCHOOL_ADMIN'));
    expect(address).toBe(page);
    await pressArrow(screen);
    expect(address).toBe(list);

    await go(screen, () => router.back());
    expect(address).toBe('/dashboard');
  });
});

it('a page that was left is out of reach of the keyboard, in a browser', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const screen = await openAppAs(PARENT);
  await go(screen, () => openScreen('/(app)/parent/schedule'));
  const [arrow] = screen.allByRole('button', 'Retour');
  expect(isOutOfReach(arrow!)).toBe(false);

  await openTab(screen, 'Journal');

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
