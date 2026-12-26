import { useContext, type Context } from 'react';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

/** Typed by its package with the React types of the site (18), which ours (19) do not accept. */
export const PhoneEdges = SafeAreaInsetsContext as unknown as Context<EdgeInsets | null>;

/** How far the top of the phone keeps a screen away from its edge; nothing where nobody says so. */
export function useTopEdge(): number {
  return useContext(PhoneEdges)?.top ?? 0;
}
