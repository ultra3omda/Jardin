import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ErrorState, Skeleton, colors } from '@klasso/ui-mobile';
import { NewEvaluationForm } from '@/components/grades/new-evaluation-form';
import { useMyClasses } from '@/lib/api/classes';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useSubjects } from '@/lib/api/subjects';
import { useAuthStore } from '@/lib/auth/store';

/** Création d'une évaluation (admin + enseignant). */
export default function NewEvaluationScreen() {
  const { t } = useTranslation();
  // Teachers can only create on their assigned classes → scope the picker.
  const isTeacher = useAuthStore((s) => s.user?.role === 'TEACHER');
  const classes = useMyClasses(isTeacher);
  const subjects = useSubjects();
  const periods = useGradePeriods();
  const failed = [classes, subjects, periods].filter(({ isError }) => isError);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      {classes.data && subjects.data && periods.data ? (
        <NewEvaluationForm
          classes={classes.data}
          subjects={subjects.data.items}
          periods={periods.data.items}
          onCreated={(id) =>
            router.replace({ pathname: '/(app)/pedagogy/evaluations/[id]', params: { id } })
          }
          onCancel={() => router.back()}
        />
      ) : failed.length > 0 ? (
        <ErrorState
          message={t('evaluations.formNotLoaded')}
          onRetry={() => failed.forEach((list) => void list.refetch())}
        />
      ) : (
        <View
          style={{ gap: 14 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('evaluations.formLoading')}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height={66} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
