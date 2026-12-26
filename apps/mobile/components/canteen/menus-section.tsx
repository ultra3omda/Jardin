import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { CardActions } from '@/components/ui/card-actions';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  MEALS_KEY,
  MENUS_KEY,
  deleteCanteenMenu,
  useCanteenMenus,
  type CanteenMenu,
} from '@/lib/api/canteen';
import { dayName } from './day-name';
import { MenuCard } from './menu-card';
import { MenuSheet } from './menu-sheet';
import { SPOTS } from '@/lib/illustrations';

/** The menus of the canteen, as the staff writes them. */
export function MenusSection() {
  const { t } = useTranslation();
  const list = useCanteenMenus();
  const [isAdding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CanteenMenu | null>(null);
  const [removing, setRemoving] = useState<CanteenMenu | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('canteen.menuCount', { count })}
        empty={{
          picture: SPOTS['menu-a-venir'],
          title: t('canteen.noMenu'),
          description: t('canteen.addMenu'),
        }}
        loadError={t('canteen.menusNotLoaded')}
        renderItem={(menu) => (
          <MenuCard menu={menu}>
            <CardActions
              of={t('canteen.theMenuOn', { day: dayName(menu.date) })}
              onEdit={() => setEditing(menu)}
              onRemove={() => setRemoving(menu)}
            />
          </MenuCard>
        )}
      />
      <Fab label={t('canteen.newMenu')} extended onPress={() => setAdding(true)} />
      {isAdding ? <MenuSheet menu={null} onClose={() => setAdding(false)} /> : null}
      {editing ? <MenuSheet menu={editing} onClose={() => setEditing(null)} /> : null}
      {removing ? (
        <DeleteDialog
          title={t('canteen.removeMenuQuestion', { day: dayName(removing.date) })}
          consequence={t('canteen.menuLost')}
          remove={() => deleteCanteenMenu(removing.id)}
          refresh={[MENUS_KEY, MEALS_KEY]}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}
