import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MealsSection } from '@/components/canteen/meals-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { useTabInAddress } from '@/lib/use-tab-in-address';

const TABS = ['meals', 'menus', 'regimes'] as const;

/** Cantine : repas du jour, menus et régimes (admin / personnel). */
export default function ManageCanteenScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabInAddress(TABS);

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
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
