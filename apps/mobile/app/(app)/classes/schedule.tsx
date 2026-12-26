import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { EmptyState, ErrorState, ScheduleGrid, colors } from '@klasso/ui-mobile';
import { useMySchedule } from '@/lib/api/classes';
import { SPOTS } from '@/lib/illustrations';

/**
 * Mon emploi du temps (enseignant / animatrice) — créneaux agrégés sur toutes
 * ses classes, dans la même grille jour × créneau que le web et les parents.
 */
export default function TeacherScheduleScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isLoadingError, refetch } = useMySchedule();
  const slots = data ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      {isLoading ? (
        <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
      ) : isLoadingError ? (
        <ErrorState message={t('schedule.notLoaded')} onRetry={() => void refetch()} />
      ) : slots.length === 0 ? (
        <EmptyState
          picture={SPOTS['semaine-vide']}
          title={t('schedule.noLesson')}
          description={t('schedule.noLessonMine')}
        />
      ) : (
        <View>
          <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 12 }}>
            {t('schedule.mineHint')}
          </Text>
          <ScheduleGrid slots={slots} secondary="class" />
        </View>
      )}
    </ScrollView>
  );
}
