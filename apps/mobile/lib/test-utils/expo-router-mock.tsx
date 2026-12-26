/**
 * Stand-in for expo-router in component tests, where no navigator is mounted:
 * `jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'))`.
 * Assert on `router.replace` / `router.push`; set the current page with `visit`,
 * and hide or show it, as a change of tab does, with `leaveScreen` / `returnToScreen`.
 */
import {
  cloneElement,
  useEffect,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Text } from 'react-native';

const watching = new Set<() => void>();

export const router = {
  /** Changes the parameters of the page, which reads them again. A link to a page already open does too. */
  setParams: jest.fn((params: Record<string, string>) => {
    current = { ...current, params: { ...current.params, ...params } };
    watching.forEach((readAgain) => readAgain());
  }),
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let current: { pathname: string; params: Record<string, string> } = { pathname: '/', params: {} };

/** Puts the test on a page, with its route parameters. */
export function visit(pathname: string, params: Record<string, string> = {}): void {
  current = { pathname, params };
  router.setParams.mockClear();
  router.push.mockClear();
  router.navigate.mockClear();
  router.replace.mockClear();
  router.back.mockClear();
  isFocused = true;
}

interface FocusEffect {
  start: () => void;
  stop: () => void;
}

const focusEffects = new Set<FocusEffect>();
let isFocused = true;

/** The page stays mounted, as tabs do, but is no longer the one displayed. */
export function leaveScreen(): void {
  isFocused = false;
  focusEffects.forEach((focusEffect) => focusEffect.stop());
}

export function returnToScreen(): void {
  isFocused = true;
  focusEffects.forEach((focusEffect) => focusEffect.start());
}

export const useRouter = () => router;
/** Nothing was left open elsewhere in the app. */
const navigation = { getRootState: () => undefined, dispatch: jest.fn() };
export const useNavigationContainerRef = () => navigation;
export const usePathname = () => current.pathname;
export const useLocalSearchParams = () =>
  useSyncExternalStore(
    (readAgain) => {
      watching.add(readAgain);
      return () => watching.delete(readAgain);
    },
    () => current.params,
  );

export function useFocusEffect(effect: () => void | (() => void)): void {
  useEffect(() => {
    let cleanup: void | (() => void);
    const focusEffect: FocusEffect = {
      start: () => {
        cleanup = effect();
      },
      stop: () => {
        cleanup?.();
        cleanup = undefined;
      },
    };
    focusEffects.add(focusEffect);
    if (isFocused) focusEffect.start();
    return () => {
      focusEffects.delete(focusEffect);
      focusEffect.stop();
    };
  }, [effect]);
}

export function Redirect({ href }: { href: unknown }) {
  useEffect(() => router.replace(href), [href]);
  return null;
}

interface LinkProps {
  href: unknown;
  children: ReactElement<{ onPress?: () => void }>;
}

/** As on a phone, it gives its press to the element it holds (`asChild`), after the one it has. */
export const Link = ({ href, children }: LinkProps) =>
  cloneElement(children, {
    onPress: () => {
      children.props.onPress?.();
      router.push(href);
    },
  });

let onTabFocus: (() => void) | undefined;
let page: ReactNode = null;

/** What the displayed tab contains, for a test of the frame around it. */
export function openInTab(content: ReactNode): void {
  page = content;
}

const FIRST_TAB = { key: 'dashboard', name: 'dashboard' };
/** What the bar at the bottom is told by the navigator, on the first screen. */
const AT_THE_FIRST_SCREEN = {
  state: { index: 0, routes: [FIRST_TAB], history: [{ type: 'route', key: FIRST_TAB.key }] },
  navigation: { emit: jest.fn(() => ({})), navigate: jest.fn(), reset: jest.fn() },
};

export function Tabs({
  children,
  screenListeners,
  screenLayout,
  tabBar,
}: {
  children?: ReactNode;
  screenListeners?: { focus?: () => void };
  screenLayout?: (props: { route: { name: string }; children: ReactNode }) => ReactNode;
  tabBar?: (props: typeof AT_THE_FIRST_SCREEN) => ReactNode;
}) {
  onTabFocus = screenListeners?.focus;
  return (
    <>
      {children}
      {screenLayout ? screenLayout({ route: FIRST_TAB, children: page }) : page}
      {tabBar?.(AT_THE_FIRST_SCREEN)}
    </>
  );
}

/** A tap on another tab, as the navigator reports it. */
export function switchTab(): void {
  onTabFocus?.();
}

Tabs.Screen = function TabsScreen() {
  return null;
};

/** A group of pages: only the titles it gives to its headers are shown. */
export function Stack({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

interface HeaderOptions {
  title?: string;
  /** What the bar draws before the title: the way back, on the first page of a section. */
  headerLeft?: (props: { canGoBack?: boolean }) => ReactNode;
}

/**
 * Inside a page, it sets the header of this page: shown here as its way back, when the page draws
 * one, then its title.
 */
Stack.Screen = function StackScreen({ options }: { name?: string; options?: HeaderOptions }) {
  return (
    <>
      {options?.headerLeft?.({ canGoBack: false })}
      {options?.title ? <Text accessibilityRole="header">{options.title}</Text> : null}
    </>
  );
};
