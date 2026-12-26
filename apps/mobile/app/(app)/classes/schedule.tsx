import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { WeekTimetable } from '@/components/timetable/week-timetable';
import { Coming } from '@/components/ui/coming';
import { useMySchedule } from '@/lib/api/classes';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

const LESSONS = [0, 1, 2, 3];
/** The seven days to choose from, then a lesson. */
const DAYS_HEIGHT = 48;
const LESSON_HEIGHT = 64;

/**
 * Mon emploi du temps (enseignant / animatrice) — créneaux agrégés sur toutes
 * ses classes : un jour à la fois sur un téléphone, la grille de la semaine au-delà.
 */
export default function TeacherScheduleScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isLoadingError, refetch } = useMySchedule();
  const refreshControl = useRefreshControl(refetch);
  const slots = data ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {isLoading ? (
        <Coming label={t('common.loading')}>
          <Skeleton height={DAYS_HEIGHT} shape="block" />
          {LESSONS.map((lesson) => (
            <Skeleton key={lesson} height={LESSON_HEIGHT} shape="block" />
          ))}
        </Coming>
      ) : isLoadingError ? (
        <ErrorState message={t('schedule.notLoaded')} onRetry={() => void refetch()} />
      ) : slots.length === 0 ? (
        <EmptyState
          picture={SPOTS['semaine-vide']}
          title={t('schedule.noLesson')}
          description={t('schedule.noLessonMine')}
        />
      ) : (
        <>
          <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
            {t('schedule.mineHint')}
          </Text>
          <WeekTimetable lessons={slots} secondary="class" />
        </>
      )}
    </ScrollView>
  );
}
