import { useState, type JSX } from 'react';
import { RefreshControl } from 'react-native';
import { colors } from '@klasso/ui-mobile';

/**
 * Pull down to reload: `refreshControl={useRefreshControl(refetch)}` on a
 * ScrollView or a FlatList. The spinner follows the gesture only, not the
 * refreshes made in the background.
 */
export function useRefreshControl(refetch: () => Promise<unknown>): JSX.Element {
  const [isRefreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  return (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
      tintColor={colors.ambre[500]}
      colors={[colors.ambre[500]]}
    />
  );
}
