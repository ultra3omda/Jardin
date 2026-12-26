import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ErrorState, Skeleton } from '@klasso/ui-mobile';
import { NewEvaluationForm } from '@/components/grades/new-evaluation-form';
import { Coming } from '@/components/ui/coming';
import { FormScreen } from '@/components/ui/form-screen';
import { useMyClasses } from '@/lib/api/classes';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useSubjects } from '@/lib/api/subjects';
import { useAuthStore } from '@/lib/auth/store';

const FIELDS = [0, 1, 2, 3, 4, 5];
/** A field under its label. */
const FIELD_HEIGHT = 72;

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
    <FormScreen contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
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
        <Coming label={t('evaluations.formLoading')} gap={16}>
          {FIELDS.map((field) => (
            <Skeleton key={field} height={FIELD_HEIGHT} shape="block" />
          ))}
        </Coming>
      )}
    </FormScreen>
  );
}
