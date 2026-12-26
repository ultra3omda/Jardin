import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import type { Lesson } from '@/components/timetable/day-lessons';
import { WeekTimetable } from '@/components/timetable/week-timetable';
import { Coming } from '@/components/ui/coming';
import { useClassDetail, type TimeSlot } from '@/lib/api/classes';
import { useMyChildren, type MyChild } from '@/lib/api/parent';
import { useRefreshControl } from '@/lib/use-refresh-control';

const CHILDREN = [0, 1];
/** The name of a child, the days to choose from and two lessons. */
const CHILD_HEIGHT = 224;
const WEEK_HEIGHT = 176;

/** Emploi du temps des enfants : un jour à la fois, lu de haut en bas. */
export default function ParentScheduleScreen() {
  const { t } = useTranslation();
  const { data: children, isLoading, refetch } = useMyChildren();
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {isLoading ? (
        <Coming label={t('common.loading')} gap={32}>
          {CHILDREN.map((child) => (
            <Skeleton key={child} height={CHILD_HEIGHT} shape="block" />
          ))}
        </Coming>
      ) : !children ? (
        <ErrorState message={t('children.notLoaded')} onRetry={() => void refetch()} />
      ) : children.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title={t('children.none')}
          description={t('children.noneText')}
        />
      ) : (
        children.map((child) => <ChildSchedule key={child.id} child={child} />)
      )}
    </ScrollView>
  );
}

function ChildSchedule({ child }: { child: MyChild }) {
  const { firstName, lastName, classId, className } = child;
  return (
    <View style={{ marginBottom: 32, gap: 12 }}>
      <View>
        <Text variant="section" accessibilityRole="header">
          {firstName} {lastName}
        </Text>
        {className ? (
          <Text variant="hint" tone="muted">
            {className}
          </Text>
        ) : null}
      </View>
      <ClassSchedule classId={classId} />
    </View>
  );
}

/** A family reads who gives each lesson; an account that was closed is no longer named. */
function lessonOf({ teacher, ...slot }: TimeSlot): Lesson {
  const teacherName = teacher?.isActive ? `${teacher.firstName} ${teacher.lastName}` : null;
  return { ...slot, teacherName };
}

/** A timetable that did not load is said so: it does not read as one nobody has written. */
function ClassSchedule({ classId }: { classId: string | null }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useClassDetail(classId ?? '');

  if (!classId) return <Text tone="muted">{t('schedule.noClass')}</Text>;
  if (isLoading) {
    return (
      <Coming label={t('common.loading')}>
        <Skeleton height={WEEK_HEIGHT} shape="block" />
      </Coming>
    );
  }
  if (!data) {
    return <ErrorState message={t('schedule.notLoaded')} onRetry={() => void refetch()} />;
  }
  if (data.timeSlots.length === 0) return <Text tone="muted">{t('schedule.notWritten')}</Text>;
  return <WeekTimetable lessons={data.timeSlots.map(lessonOf)} secondary="room" />;
}
