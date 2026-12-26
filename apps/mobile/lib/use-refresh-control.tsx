import { useState, type JSX } from 'react';
import { RefreshControl } from 'react-native';
import { useTheme } from '@klasso/ui-mobile';

/**
 * Pull down to reload: `refreshControl={useRefreshControl(refetch)}` on a
 * ScrollView or a FlatList. The spinner follows the gesture only, not the
 * refreshes made in the background.
 */
export function useRefreshControl(refetch: () => Promise<unknown>): JSX.Element {
  const [isRefreshing, setRefreshing] = useState(false);
  const { primary } = useTheme();

  async function refresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  return (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
      tintColor={primary}
      colors={[primary]}
    />
  );
}
