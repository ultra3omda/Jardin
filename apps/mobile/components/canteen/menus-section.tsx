import { useState } from 'react';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useCanteenMenus } from '@/lib/api/canteen';
import { MenuCard } from './menu-card';
import { MenuSheet } from './menu-sheet';

/** The menus of the canteen, as the staff writes them. */
export function MenusSection() {
  const list = useCanteenMenus();
  const [isAdding, setAdding] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={['menu', 'menus']}
        empty={{
          icon: 'restaurant-outline',
          title: 'Aucun menu',
          description: 'Ajoutez le menu du jour avec +.',
        }}
        loadError="Impossible de charger la cantine."
        renderItem={(menu) => <MenuCard menu={menu} />}
      />
      <Fab label="Nouveau menu" extended onPress={() => setAdding(true)} />
      {isAdding ? <MenuSheet onClose={() => setAdding(false)} /> : null}
    </View>
  );
}
