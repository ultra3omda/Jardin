import { useLocalSearchParams, useRouter } from 'expo-router';

/**
 * The part of a screen that is shown, kept in its address (`?tab=`): the page reloaded, or opened
 * again by its address, shows the same one. An address that names no part gives the first.
 */
export function useTabInAddress<T extends string>(
  tabs: readonly [T, ...T[]],
): [T, (tab: T) => void] {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const chosen = tabs.find((value) => value === tab) ?? tabs[0];
  return [chosen, (value) => router.setParams({ tab: value })];
}
