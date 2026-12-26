import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, Text } from '@klasso/ui-mobile';
import { SearchField } from '@/components/ui/search-field';
import { LIVE_DATA_STALE_MS } from '@/lib/api/live-data';
import {
  MEAL_PLANS_KEY,
  joinStudentsWithPlans,
  listMealPlans,
  type MealPlan,
} from '@/lib/api/meal-plans';
import {
  searchStudents,
  useStudentDirectory,
  type StudentDirectoryEntry,
} from '@/lib/api/student-directory';
import i18n from '@/lib/i18n';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { MealPlanSheet } from './meal-plan-sheet';

/** Régimes alimentaires (1/élève) — gestion admin/personnel sur mobile. */
export function MealPlansSection() {
  const { t } = useTranslation();
  const studentsQuery = useStudentDirectory();
  const plansQuery = useQuery({
    queryKey: MEAL_PLANS_KEY,
    queryFn: listMealPlans,
    staleTime: LIVE_DATA_STALE_MS,
  });

  const reload = () => Promise.all([studentsQuery.refetch(), plansQuery.refetch()]);
  // Both or nothing: without the diets, every pupil would read "Régime non défini".
  if (studentsQuery.data && plansQuery.data) {
    return <Diets students={studentsQuery.data} plans={plansQuery.data} onRefresh={reload} />;
  }
  if (studentsQuery.isFetching || plansQuery.isFetching) {
    return (
      <View
        style={{ gap: 12 }}
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
      >
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={72} shape="block" />
        ))}
      </View>
    );
  }
  return <ErrorState message={t('canteen.dietsNotLoaded')} onRetry={() => void reload()} />;
}

function countLabel(found: number, total: number): string {
  const shown = i18n.t('students.count', { count: found });
  return found === total ? shown : i18n.t('common.shownOf', { shown, total });
}

interface DietsProps {
  students: StudentDirectoryEntry[];
  plans: MealPlan[];
  onRefresh: () => Promise<unknown>;
}

function Diets({ students, plans, onRefresh }: DietsProps) {
  const { t } = useTranslation();
  const refreshControl = useRefreshControl(onRefresh);
  const [typed, setTyped] = useState('');
  const [editing, setEditing] = useState<{
    student: StudentDirectoryEntry;
    plan: MealPlan | null;
  } | null>(null);
  const rows = useMemo(
    () => joinStudentsWithPlans(searchStudents(students, typed), plans),
    [students, plans, typed],
  );

  if (students.length === 0) {
    return (
      <EmptyState
        icon="people-outline"
        title={t('students.none')}
        description={t('students.addFirst')}
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={({ student }) => student.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 8, marginBottom: 12 }}>
            <SearchField label={t('students.search')} value={typed} onChange={setTyped} />
            {rows.length > 0 ? (
              <Text variant="hint" tone="muted" accessibilityLiveRegion="polite">
                {countLabel(rows.length, students.length)}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={t('common.noResultFor', { text: typed.trim() })}
            description={t('common.checkSpelling')}
          />
        }
        renderItem={({ item }) => <DietRow {...item} onPress={() => setEditing(item)} />}
      />
      {editing ? <MealPlanSheet {...editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

function DietRow({
  student,
  plan,
  onPress,
}: {
  student: StudentDirectoryEntry;
  plan: MealPlan | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const diet = plan ? t(`canteen.regimes.${plan.regime}`) : t('canteen.dietUnknown');
  return (
    <Card onPress={onPress} style={{ marginBottom: 12 }}>
      <Text variant="cardTitle">
        {student.firstName} {student.lastName}
      </Text>
      <Text variant="hint" tone={plan ? 'default' : 'muted'}>
        {plan?.allergies
          ? t('canteen.dietAndAllergies', { diet, allergies: plan.allergies })
          : diet}
      </Text>
    </Card>
  );
}
