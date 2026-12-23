/**
 * Stand-in for expo-router in component tests, where no navigator is mounted:
 * `jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'))`.
 * Assert on `router.replace` / `router.push`; set the current page with `visit`.
 */
import { useEffect, type ReactNode } from 'react';

export const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let current: { pathname: string; params: Record<string, string> } = { pathname: '/', params: {} };

/** Puts the test on a page, with its route parameters. */
export function visit(pathname: string, params: Record<string, string> = {}): void {
  current = { pathname, params };
  router.push.mockClear();
  router.replace.mockClear();
  router.back.mockClear();
}

export const useRouter = () => router;
export const usePathname = () => current.pathname;
export const useLocalSearchParams = () => current.params;

export function useFocusEffect(effect: () => void | (() => void)): void {
  useEffect(effect, [effect]);
}

export function Redirect({ href }: { href: unknown }) {
  useEffect(() => router.replace(href), [href]);
  return null;
}

export function Tabs({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
Tabs.Screen = function TabsScreen() {
  return null;
};
