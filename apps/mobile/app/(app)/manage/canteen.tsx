import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MealsSection } from '@/components/canteen/meals-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';

const TABS = ['meals', 'menus', 'regimes'] as const;

/** Cantine : repas du jour, menus et régimes (admin / personnel). */
export default function ManageCanteenScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<(typeof TABS)[number]>('meals');

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <SegmentedTabs
          tabs={TABS.map((value) => ({ value, label: t(`canteen.tabs.${value}`) }))}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'meals' ? <MealsSection /> : null}
      {tab === 'menus' ? <MenusSection /> : null}
      {tab === 'regimes' ? (
        <View style={{ flex: 1, padding: 16 }}>
          <MealPlansSection />
        </View>
      ) : null}
    </View>
  );
}
