import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';

/**
 * What a menu serves and contains. Allergens nobody wrote are said to be missing:
 * a blank would look like a menu without any.
 */
export function MenuContents({ menu }: { menu: CanteenMenu }) {
  const dishes = menu.dishes.map(({ name }) => name).join(', ');
  return (
    <View style={{ gap: 4 }}>
      {menu.starter ? <Line label="Entrée" value={menu.starter} /> : null}
      {menu.main ? <Line label="Plat" value={menu.main} /> : null}
      {menu.dessert ? <Line label="Dessert" value={menu.dessert} /> : null}
      {menu.vegetarian ? <Line label="Végétarien" value={menu.vegetarian} /> : null}
      {dishes ? <Line label="Plats servis" value={dishes} /> : null}
      <Line label="Allergènes" value={menu.allergens.join(', ') || 'Non renseignés'} />
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], width: 88 }}>
        {label}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], flex: 1 }}>{value}</Text>
    </View>
  );
}
