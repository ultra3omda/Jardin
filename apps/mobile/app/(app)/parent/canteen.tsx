import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { EmptyState, ErrorState, Picker, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { ChildMeals } from '@/components/canteen/child-meals';
import { MEALS_KEY, MENUS_KEY } from '@/lib/api/canteen';
import { useMyChildren, type MyChild } from '@/lib/api/parent';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Cantine (parent) : les menus et les repas de ses enfants pour les prochains jours. */
export default function ParentCanteenScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const children = useMyChildren();
  const refreshControl = useRefreshControl(() =>
    Promise.all([
      children.refetch(),
      queryClient.invalidateQueries({ queryKey: MEALS_KEY }),
      queryClient.invalidateQueries({ queryKey: MENUS_KEY }),
    ]),
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {children.data ? (
        <Meals kids={children.data} />
      ) : children.isPending ? (
        <View
          style={{ gap: 12 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={128} shape="block" />
          ))}
        </View>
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
        <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
          {t('canteen.mealsOf', whose(`${child.firstName} ${child.lastName}`))}
        </Text>
      )}
      <ChildMeals key={child.id} child={child} />
    </>
  );
}
