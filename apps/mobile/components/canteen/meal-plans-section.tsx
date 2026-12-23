import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { EmptyState, ErrorState, colors, radius } from '@klasso/ui-mobile';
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
import { MealPlanSheet } from './meal-plan-sheet';

/** Régimes alimentaires (1/élève) — gestion admin/personnel sur mobile. */
export function MealPlansSection() {
  const studentsQuery = useStudentDirectory();
  const plansQuery = useQuery({
    queryKey: MEAL_PLANS_KEY,
    queryFn: listMealPlans,
    staleTime: LIVE_DATA_STALE_MS,
  });

  // Both or nothing: without the diets, every pupil would read "Régime non défini".
  if (studentsQuery.data && plansQuery.data) {
    return <Diets students={studentsQuery.data} plans={plansQuery.data} />;
  }
  if (studentsQuery.isFetching || plansQuery.isFetching) {
    return <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />;
  }
  return (
    <ErrorState
      message="Impossible de charger les régimes."
      onRetry={() => {
        void studentsQuery.refetch();
        void plansQuery.refetch();
      }}
    />
  );
}

function countLabel(found: number, total: number): string {
  const label = `${found} élève${found > 1 ? 's' : ''}`;
  return found === total ? label : `${label} sur ${total}`;
}

function Diets({ students, plans }: { students: StudentDirectoryEntry[]; plans: MealPlan[] }) {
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
        title="Aucun élève"
        description="Ajoutez des élèves d'abord."
      />
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={({ student }) => student.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 8, marginBottom: 12 }}>
            <SearchField label="Rechercher un élève" value={typed} onChange={setTyped} />
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 12, color: colors.ink[500] }}>
              {countLabel(rows.length, students.length)}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={`Aucun résultat pour « ${typed.trim()} »`}
            description="Vérifiez l'orthographe, ou cherchez seulement une partie du nom."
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
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {student.firstName} {student.lastName}
      </Text>
      <Text style={{ fontSize: 13, color: plan ? colors.ink[700] : colors.ink[500], marginTop: 4 }}>
        {plan ? t(`canteen.regimes.${plan.regime}`) : 'Régime non défini'}
        {plan?.allergies ? ` · allergies : ${plan.allergies}` : ''}
      </Text>
    </Pressable>
  );
}
