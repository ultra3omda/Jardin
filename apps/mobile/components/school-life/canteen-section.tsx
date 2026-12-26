import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, useDelayedFlag } from '@klasso/ui-mobile';
import { MenuCard } from '@/components/canteen/menu-card';
import { MoreEntries } from '@/components/ui/searchable-list';
import { useCanteenMenus } from '@/lib/api/canteen';
import { SPOTS } from '@/lib/illustrations';

/** The menus of the canteen, as parents read them. */
export function CanteenSection() {
  const { t } = useTranslation();
  const list = useCanteenMenus();
  const isWaiting = useDelayedFlag(list.isLoading);

  if (list.isLoading) {
    return isWaiting ? (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        style={{ gap: 16 }}
      >
        <Skeleton height={104} shape="block" />
        <Skeleton height={104} shape="block" />
      </View>
    ) : null;
  }
  if (list.isError) {
    return <ErrorState message={t('canteen.menusNotLoaded')} onRetry={() => void list.refetch()} />;
  }
  if (list.total === 0) {
    return (
      <EmptyState
        picture={SPOTS['menu-a-venir']}
        title={t('canteen.noMenu')}
        description={t('canteen.menusToCome')}
      />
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
