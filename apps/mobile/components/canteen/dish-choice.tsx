import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { RemotePicker } from '@/components/students/remote-picker';
import { useDishes, type MenuDish } from '@/lib/api/canteen';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';

/** The API takes no more on one menu. */
const MAX_DISHES = 20;

interface DishChoiceProps {
  /** Those of a menu stay here even when they have left the catalogue. */
  chosen: MenuDish[];
  onChange: (dishes: MenuDish[]) => void;
}

/** The dishes a menu serves, taken from the catalogue. Each one says its allergens. */
export function DishChoice({ chosen, onChange }: DishChoiceProps) {
  const { t } = useTranslation();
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
        label={t('canteen.courses.dishes')}
        value=""
        onChange={add}
        source={catalogue}
        options={others.map((dish) => ({
          value: dish.id,
          label: dish.name,
          hint: allergensOf(dish),
        }))}
        placeholder={t('canteen.addDish')}
        emptyPlaceholder={
          isFull ? t('canteen.dishLimit', { max: MAX_DISHES }) : t('canteen.noOtherDish')
        }
        emptyText={t('canteen.noDishFound')}
        loadError={t('canteen.dishesNotLoaded')}
      />
      {chosen.map((dish) => (
        <ChosenDish
          key={dish.id}
          dish={dish}
          onRemove={() => onChange(chosen.filter(({ id }) => id !== dish.id))}
        />
      ))}
      <Text style={{ fontSize: 12, color: colors.ink[500] }}>{t('canteen.allergensCompared')}</Text>
    </View>
  );
}

const allergensOf = ({ allergens }: MenuDish) => listOf(allergens) || i18n.t('canteen.noAllergens');

function ChosenDish({ dish, onRemove }: { dish: MenuDish; onRemove: () => void }) {
  const { t } = useTranslation();
  const remove = t('common.remove');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>{dish.name}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{allergensOf(dish)}</Text>
      </View>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={t('common.actionOn', { action: remove, what: dish.name })}
        hitSlop={8}
      >
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>{remove}</Text>
      </Pressable>
    </View>
  );
}
