import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ErrorState, Skeleton } from '@klasso/ui-mobile';
import { MarkSheet } from '@/components/grades/mark-sheet';
import { Coming } from '@/components/ui/coming';
import { FormScreen } from '@/components/ui/form-screen';
import { useEvaluationDetail } from '@/lib/api/evaluations';
import { useRefreshControl } from '@/lib/use-refresh-control';

const PLACEHOLDERS = [0, 1, 2, 3, 4];
/** The line of a pupil (MASTER.md § 3). */
const ROW_HEIGHT = 56;

/** Saisie des notes d'une évaluation (admin + enseignant). */
export default function GradeEntryScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: sheet, isError, refetch } = useEvaluationDetail(id);
  const refreshControl = useRefreshControl(refetch);

  return (
    <FormScreen
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      keyboardDismissMode="on-drag"
      refreshControl={refreshControl}
    >
      {sheet ? (
        <MarkSheet sheet={sheet} />
      ) : isError ? (
        <ErrorState
          message={t('evaluations.oneNotLoaded')}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <Coming label={t('marks.loading')}>
          {PLACEHOLDERS.map((placeholder) => (
            <Skeleton key={placeholder} height={ROW_HEIGHT} shape="block" />
          ))}
        </Coming>
      )}
    </FormScreen>
  );
}
