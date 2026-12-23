import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MealsSection } from '@/components/canteen/meals-section';
import { MenusSection } from '@/components/canteen/menus-section';

type Tab = 'meals' | 'menus' | 'regimes';

const TABS: { key: Tab; label: string }[] = [
  { key: 'meals', label: 'Repas' },
  { key: 'menus', label: 'Menus' },
  { key: 'regimes', label: 'Régimes' },
];

/** Cantine : repas du jour, menus et régimes (admin / personnel). */
export default function ManageCanteenScreen() {
  const [tab, setTab] = useState<Tab>('meals');

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 0 }}>
        {TABS.map(({ key, label }) => {
          const isActive = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: radius.md,
                backgroundColor: isActive ? colors.ambre[500] : colors.white,
                borderWidth: 1,
                borderColor: isActive ? colors.ambre[500] : colors.paper[100],
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: isActive ? colors.white : colors.ink[900],
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'meals' ? (
        <MealsSection />
      ) : tab === 'menus' ? (
        <MenusSection />
      ) : (
        <View style={{ flex: 1, padding: 16 }}>
          <MealPlansSection />
        </View>
      )}
    </View>
  );
}
