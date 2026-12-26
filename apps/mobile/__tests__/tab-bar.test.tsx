/** The bar of the tabs: five at most for every role, the chosen one in the colour of the school. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Platform, StyleSheet, Vibration, type TextStyle, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { ThemeProvider, buildTheme } from '@klasso/ui-mobile';
import { MobileTabBar } from '@/components/tab-bar';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { ALL_TAB_NAMES } from '@/lib/tabs';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const SCHOOL_THEME = buildTheme('#7e22ce');
const ROUTES = [...ALL_TAB_NAMES, 'manage', 'bulletin/[id]'].map((name) => ({ key: name, name }));
const navigation = {
  emit: jest.fn(() => ({ defaultPrevented: false })),
  navigate: jest.fn(),
  reset: jest.fn(),
};

/** The bar as the navigator draws it for someone, on the page that is displayed. */
async function openBar(role: UserRole, shown = 'dashboard', unread = 0): Promise<Screen> {
  installFakeApi({ 'GET /api/notifications/unread-count': () => json(200, { count: unread }) });
  await openSession(sessionOf({ ...TEACHER, role }, 'bar'));
  const index = ROUTES.findIndex(({ name }) => name === shown);
  const state = { index, routes: ROUTES, history: [{ type: 'route', key: shown }] };
  const props = { state, navigation } as unknown as BottomTabBarProps;
  return render(
    <WithQueries>
      <ThemeProvider value={SCHOOL_THEME}>
        <MobileTabBar {...props} />
      </ThemeProvider>
    </WithQueries>,
  );
}

const namesOf = (screen: Screen) =>
  screen.allByRole('tab').map(({ props }) => props.accessibilityLabel as string);
const chosenOf = (screen: Screen) =>
  screen
    .allByRole('tab')
    .filter(({ props }) => (props.accessibilityState as { selected: boolean }).selected)
    .map(({ props }) => props.accessibilityLabel as string);

const styleOf = <Style,>(node: ReactTestInstance) => StyleSheet.flatten(node.props.style) as Style;
function labelOf(screen: Screen, text: string): ReactTestInstance {
  const [label] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children[0] === text,
  );
  if (!label) throw new Error(`No text « ${text} »`);
  return label;
}

/** The colour of the closest thing painted behind a text. */
function paintedBehind(node: ReactTestInstance): unknown {
  for (let around = node.parent; around; around = around.parent) {
    const colour = styleOf<ViewStyle | undefined>(around)?.backgroundColor;
    if (typeof around.type === 'string' && colour) return colour;
  }
  return undefined;
}

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => jest.clearAllMocks());
afterEach(async () => {
  jest.restoreAllMocks();
  await endSession(null);
});

describe('the tabs of each role', () => {
  it.each([
    ['SCHOOL_ADMIN', ['Accueil', 'Élèves', 'Messages', 'Notifs', 'Plus']],
    ['TEACHER', ['Accueil', 'Classes', 'Journal', 'Messages', 'Plus']],
    ['PARENT', ['Accueil', 'Journal', 'Messages', 'Notifs', 'Profil']],
    ['STAFF', ['Accueil', 'Messages', 'Notifs', 'Profil']],
    ['SUPER_ADMIN', ['Accueil', 'Notifs', 'Profil']],
    ['COMMERCIAL', ['Accueil', 'Organisations', 'Notifs', 'Profil']],
  ] as const)('are five at most for %s', async (role, names) => {
    const screen = await openBar(role);

    expect(namesOf(screen)).toEqual(names);
    expect(screen.texts()).toEqual(names);
  });
});

describe('the chosen tab', () => {
  it('takes the colour of the school on its label, with nothing painted behind it', async () => {
    const screen = await openBar('PARENT', 'messages');

    expect(chosenOf(screen)).toEqual(['Messages']);
    expect(styleOf<TextStyle>(labelOf(screen, 'Messages')).color).toBe(SCHOOL_THEME.primaryText);
    expect(styleOf<TextStyle>(labelOf(screen, 'Accueil')).color).not.toBe(SCHOOL_THEME.primaryText);
    const painted = screen.root
      .findAll(({ type }) => (type as unknown) === 'View')
      .map((view) => styleOf<ViewStyle>(view)?.backgroundColor);
    expect(painted).not.toContain(SCHOOL_THEME.primaryTint);
  });

  it('writes its label in 12 points, the smallest size of the app', async () => {
    const screen = await openBar('SCHOOL_ADMIN');

    const sizes = ['Accueil', 'Élèves', 'Messages', 'Notifs', 'Plus'].map(
      (name) => styleOf<TextStyle>(labelOf(screen, name)).fontSize,
    );
    expect(new Set(sizes)).toEqual(new Set([12]));
  });

  it.each([
    ['TEACHER', 'profile'],
    ['TEACHER', 'notifications'],
    ['SCHOOL_ADMIN', 'classes'],
    ['SCHOOL_ADMIN', 'pedagogy'],
    // A tool that lives in another section.
    ['SCHOOL_ADMIN', 'life'],
    ['TEACHER', 'students'],
  ] as const)('is « Plus » for %s on a page that was opened from there: %s', async (role, page) => {
    const screen = await openBar(role, page);

    expect(chosenOf(screen)).toEqual(['Plus']);
  });

  it.each([
    ['PARENT', 'students'],
    ['STAFF', 'manage'],
    ['SCHOOL_ADMIN', 'bulletin/[id]'],
  ] as const)('is none for %s on a page that no tab leads to: %s', async (role, page) => {
    const screen = await openBar(role, page);

    expect(chosenOf(screen)).toEqual([]);
  });
});

describe('a press on a tab', () => {
  it('opens it, with a pulse under the finger', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const pulse = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const screen = await openBar('TEACHER');

    await screen.press('Journal', 'tab');

    expect(navigation.navigate).toHaveBeenCalledWith('life');
    expect(pulse).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the one that is displayed', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const pulse = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const screen = await openBar('TEACHER', 'life');

    await screen.press('Journal', 'tab');

    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(pulse).not.toHaveBeenCalled();
  });

  it('leads back to « Plus » from a page that was opened there', async () => {
    const screen = await openBar('TEACHER', 'profile');

    await screen.press('Plus', 'tab');

    expect(navigation.navigate).toHaveBeenCalledWith('manage');
  });
});

describe('what waits to be read', () => {
  it('is counted on the bell, in the colour of the school and not in red', async () => {
    const screen = await openBar('PARENT', 'dashboard', 3);

    expect(namesOf(screen)).toContain('Notifs, 3 non lues');
    const count = labelOf(screen, '3');
    expect(styleOf<TextStyle>(count).fontSize).toBe(12);
    expect(paintedBehind(count)).toBe(SCHOOL_THEME.primary);
  });

  it('is counted on « Plus » for a teacher, who finds the notifications there', async () => {
    const screen = await openBar('TEACHER', 'dashboard', 12);

    expect(namesOf(screen)).toContain('Plus, 12 non lues');
    expect(screen.texts()).toContain('9+');
  });

  it('is counted nowhere when everything is read', async () => {
    const screen = await openBar('TEACHER');

    expect(namesOf(screen)).toEqual(['Accueil', 'Classes', 'Journal', 'Messages', 'Plus']);
  });
});
