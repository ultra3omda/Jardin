import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { EmptyState, ErrorState, Picker, colors } from '@klasso/ui-mobile';
import { ChildMeals } from '@/components/canteen/child-meals';
import { useMyChildren, type MyChild } from '@/lib/api/parent';

/** Cantine (parent) : les menus et les repas de ses enfants pour les prochains jours. */
export default function ParentCanteenScreen() {
  const { t } = useTranslation();
  const children = useMyChildren();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      {children.data ? (
        <Meals kids={children.data} />
      ) : children.isPending ? (
        <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 16 }} />
      ) : (
        <ErrorState message={t('children.notLoaded')} onRetry={() => void children.refetch()} />
      )}
    </ScrollView>
  );
}

function Meals({ kids }: { kids: MyChild[] }) {
  const { t } = useTranslation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const child = kids.find(({ id }) => id === chosenId) ?? kids[0];

  if (!child) {
    return (
      <EmptyState
        icon="restaurant-outline"
        title={t('children.none')}
        description={t('children.noneText')}
      />
    );
  }
  return (
    <>
      {kids.length > 1 ? (
        <Picker
          label={t('children.child')}
          value={child.id}
          onChange={setChosenId}
          options={kids.map((kid) => ({
            value: kid.id,
            label: `${kid.firstName} ${kid.lastName}`,
            hint: kid.className ?? undefined,
          }))}
        />
      ) : (
        <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 12 }}>
          {t('canteen.mealsOf', whose(`${child.firstName} ${child.lastName}`))}
        </Text>
      )}
      <ChildMeals key={child.id} child={child} />
    </>
  );
}
