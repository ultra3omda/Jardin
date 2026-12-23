import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
}

/** The menu of a day, for the staff and for parents. */
export function MenuCard({ menu }: { menu: CanteenMenu }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.paper[100],
        marginBottom: 10,
      }}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: '700',
          color: colors.ink[900],
          textTransform: 'capitalize',
        }}
      >
        {formatDate(menu.date)}
      </Text>
      {menu.starter ? <Line label="Entrée" value={menu.starter} /> : null}
      {menu.main ? <Line label="Plat" value={menu.main} /> : null}
      {menu.dessert ? <Line label="Dessert" value={menu.dessert} /> : null}
      {menu.vegetarian ? <Line label="Végétarien" value={menu.vegetarian} /> : null}
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 4 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], width: 88 }}>
        {label}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], flex: 1 }}>{value}</Text>
    </View>
  );
}
