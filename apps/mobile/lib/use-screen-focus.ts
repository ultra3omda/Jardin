import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * True while this screen is the one displayed. Tabs and stacks keep the other
 * screens mounted: pass it as `enabled` to a query that must be fresh on
 * display and quiet otherwise.
 */
export function useScreenFocus(): boolean {
  const [isFocused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return isFocused;
}
