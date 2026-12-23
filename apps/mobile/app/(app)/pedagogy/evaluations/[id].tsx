import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { MarkSheet } from '@/components/grades/mark-sheet';
import { useEvaluationDetail } from '@/lib/api/evaluations';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Saisie des notes d'une évaluation (admin + enseignant). */
export default function GradeEntryScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: sheet, isError, refetch } = useEvaluationDetail(id);
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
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
        <View
          style={{ gap: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('marks.loading')}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={56} radius={radius.lg} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
