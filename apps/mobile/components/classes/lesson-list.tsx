import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  ConfirmDialog,
  ErrorState,
  Skeleton,
  Text,
  semantic,
  useDelayedFlag,
} from '@klasso/ui-mobile';
import { DeleteButton } from '@/components/lists/delete-button';
import { Refusal } from '@/components/ui/refusal';
import { CLASSES_KEYS, deleteTimeSlot, useClassDetail, type TimeSlot } from '@/lib/api/classes';
import i18n from '@/lib/i18n';
import { dayName } from '@/lib/school/week-days';

/** The lessons of a class, from Monday to Sunday, each of which can be removed. */
export function LessonList({ classId }: { classId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useClassDetail(classId);
  const lessons = useMemo(() => [...(data?.timeSlots ?? [])].sort(byTime), [data]);

  if (isLoading) return <LessonPlaceholders />;
  if (!data) {
    return <ErrorState message={t('schedule.notLoaded')} onRetry={() => void refetch()} />;
  }
  if (lessons.length === 0) {
    return (
      <Text variant="hint" tone="muted" style={{ marginBottom: 12 }}>
        {t('schedule.noLessonYet')}
      </Text>
    );
  }
  return (
    <ScrollView style={{ maxHeight: 240, marginBottom: 12 }}>
      {lessons.map((lesson) => (
        <LessonRow key={lesson.id} lesson={lesson} />
      ))}
    </ScrollView>
  );
}

/** Nothing for a short wait, then the shape of the lessons (MASTER.md § 8). */
function LessonPlaceholders() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16, marginVertical: 16 }}
    >
      {[0, 1, 2].map((placeholder) => (
        <View key={placeholder} style={{ gap: 8 }}>
          <Skeleton width="50%" height={14} />
          <Skeleton width="75%" height={12} />
        </View>
      ))}
    </View>
  );
}

function byTime(a: TimeSlot, b: TimeSlot): number {
  return a.dayOfWeek - b.dayOfWeek || a.periodStart.localeCompare(b.periodStart);
}

function describe({ subject, teacher, room }: TimeSlot): string {
  const name = teacher && `${teacher.firstName} ${teacher.lastName}`;
  const isClosed = teacher?.isActive === false;
  const who = isClosed ? i18n.t('schedule.accountClosed', { name }) : name;
  return [subject, who, room].filter(Boolean).join(' · ');
}

function LessonRow({ lesson }: { lesson: TimeSlot }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [isAsking, setIsAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteTimeSlot(lesson.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLASSES_KEYS.all }),
  });
  const when = `${dayName(lesson.dayOfWeek)} · ${lesson.periodStart}–${lesson.periodEnd}`;

  return (
    <View
      style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: semantic.hairline }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="hintStrong">{when}</Text>
          <Text variant="hint" tone="muted">
            {describe(lesson)}
          </Text>
        </View>
        <DeleteButton
          label={t('schedule.removeLesson', { lesson: `${lesson.subject}, ${when}` })}
          onPress={() => setIsAsking(true)}
        />
      </View>
      <Refusal error={remove.error} />
      <ConfirmDialog
        visible={isAsking}
        title={t('schedule.removeLessonTitle')}
        message={`${when} (${lesson.subject})`}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setIsAsking(false) })}
        onCancel={() => setIsAsking(false)}
      />
    </View>
  );
}
