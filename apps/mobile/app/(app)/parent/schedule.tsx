import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { EmptyState, ErrorState, ScheduleGrid, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { useClassDetail } from '@/lib/api/classes';
import { useMyChildren, type MyChild } from '@/lib/api/parent';

/** Emploi du temps des enfants — même grille jour × créneau que le web. */
export default function ParentScheduleScreen() {
  const { t } = useTranslation();
  const { data: children, isLoading, refetch } = useMyChildren();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      {isLoading ? (
        <View
          style={{ gap: 12 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}
        >
          {[0, 1].map((i) => (
            <Skeleton key={i} height={120} radius={radius.lg} />
          ))}
        </View>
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
    <View style={{ marginBottom: 24 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}
      >
        {firstName} {lastName}
      </Text>
      {className ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{className}</Text>
      ) : null}
      <View style={{ marginTop: 10 }}>
        <ClassSchedule classId={classId} />
      </View>
    </View>
  );
}

/** A timetable that did not load is said so: it does not read as one nobody has written. */
function ClassSchedule({ classId }: { classId: string | null }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useClassDetail(classId ?? '');

  if (!classId) return <Note>{t('schedule.noClass')}</Note>;
  if (isLoading) return <Skeleton height={96} radius={radius.lg} />;
  if (!data) {
    return <ErrorState message={t('schedule.notLoaded')} onRetry={() => void refetch()} />;
  }
  if (data.timeSlots.length === 0) return <Note>{t('schedule.notWritten')}</Note>;
  return <ScheduleGrid slots={data.timeSlots} secondary="room" />;
}

function Note({ children }: { children: string }) {
  return <Text style={{ fontSize: 13, color: colors.ink[500] }}>{children}</Text>;
}
