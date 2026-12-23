import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { RemotePicker } from '@/components/students/remote-picker';
import { useDishes, type MenuDish } from '@/lib/api/canteen';

/** The API takes no more on one menu. */
const MAX_DISHES = 20;

interface DishChoiceProps {
  /** Those of a menu stay here even when they have left the catalogue. */
  chosen: MenuDish[];
  onChange: (dishes: MenuDish[]) => void;
}

/** The dishes a menu serves, taken from the catalogue. Each one says its allergens. */
export function DishChoice({ chosen, onChange }: DishChoiceProps) {
  const catalogue = useDishes();
  const isFull = chosen.length >= MAX_DISHES;
  const others = (catalogue.data ?? []).filter(
    (dish) => !isFull && dish.active && !chosen.some(({ id }) => id === dish.id),
  );

  function add(id: string) {
    const dish = others.find((other) => other.id === id);
    if (dish) onChange([...chosen, dish]);
  }

  return (
    <View style={{ marginBottom: 14 }}>
      <RemotePicker
        label="Plats servis"
        value=""
        onChange={add}
        source={catalogue}
        options={others.map((dish) => ({
          value: dish.id,
          label: dish.name,
          hint: allergensOf(dish),
        }))}
        placeholder="Ajouter un plat…"
        emptyPlaceholder={isFull ? `${MAX_DISHES} plats au maximum` : 'Aucun autre plat'}
        emptyText="Aucun plat ne correspond."
        loadError="Impossible de charger les plats."
      />
      {chosen.map((dish) => (
        <ChosenDish
          key={dish.id}
          dish={dish}
          onRemove={() => onChange(chosen.filter(({ id }) => id !== dish.id))}
        />
      ))}
      <Text style={{ fontSize: 12, color: colors.ink[500] }}>
        Leurs allergènes sont affichés sur le menu et comparés aux allergies des enfants.
      </Text>
    </View>
  );
}

const allergensOf = ({ allergens }: MenuDish) =>
  allergens.join(', ') || 'Allergènes non renseignés';

function ChosenDish({ dish, onRemove }: { dish: MenuDish; onRemove: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>{dish.name}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{allergensOf(dish)}</Text>
      </View>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Retirer ${dish.name}`}
        hitSlop={8}
      >
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.status.danger500 }}>
          Retirer
        </Text>
      </Pressable>
    </View>
  );
}
