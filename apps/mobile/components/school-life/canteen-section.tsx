import { View } from 'react-native';

import { MenuCard } from '@/components/canteen/menu-card';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { EmptyView } from '@/components/ui/empty-view';
import { ErrorView } from '@/components/ui/error-view';
import { MoreEntries } from '@/components/ui/searchable-list';
import { useCanteenMenus } from '@/lib/api/canteen';

/** The menus of the canteen, as parents read them. */
export function CanteenSection() {
  const list = useCanteenMenus();

  if (list.isLoading) {
    return (
      <View style={{ gap: 10 }}>
        <CardSkeleton height={100} />
        <CardSkeleton height={100} />
      </View>
    );
  }
  if (list.isError) {
    return (
      <ErrorView message="Impossible de charger les menus." onRetry={() => void list.refetch()} />
    );
  }
  if (list.total === 0) {
    return (
      <EmptyView icon="🍽️" title="Aucun menu" subtitle="Les menus de la cantine apparaîtront ici." />
    );
  }

  return (
    <View>
      {list.items.map((menu) => (
        <MenuCard key={menu.id} menu={menu} />
      ))}
      <MoreEntries list={list} />
    </View>
  );
}
