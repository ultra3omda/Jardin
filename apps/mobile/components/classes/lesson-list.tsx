import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog, ErrorState, colors } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { CLASSES_KEYS, deleteTimeSlot, useClassDetail, type TimeSlot } from '@/lib/api/classes';
import { dayName } from '@/lib/school/week-days';

/** The lessons of a class, from Monday to Sunday, each of which can be removed. */
export function LessonList({ classId }: { classId: string }) {
  const { data, isLoading, refetch } = useClassDetail(classId);
  const lessons = useMemo(() => [...(data?.timeSlots ?? [])].sort(byTime), [data]);

  if (isLoading) {
    return <ActivityIndicator color={colors.ambre[500]} style={{ marginVertical: 16 }} />;
  }
  if (!data) {
    return (
      <ErrorState
        message="Impossible de charger l'emploi du temps."
        onRetry={() => void refetch()}
      />
    );
  }
  if (lessons.length === 0) {
    return (
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 12 }}>
        Aucun créneau pour l&apos;instant.
      </Text>
    );
  }
  return (
    <ScrollView style={{ maxHeight: 220, marginBottom: 12 }}>
      {lessons.map((lesson) => (
        <LessonRow key={lesson.id} lesson={lesson} />
      ))}
    </ScrollView>
  );
}

function byTime(a: TimeSlot, b: TimeSlot): number {
  return a.dayOfWeek - b.dayOfWeek || a.periodStart.localeCompare(b.periodStart);
}

function describe({ subject, teacher, room }: TimeSlot): string {
  const who = teacher && `${teacher.firstName} ${teacher.lastName}`;
  const name = who && teacher.isActive === false ? `${who} (compte désactivé)` : who;
  return [subject, name, room].filter(Boolean).join(' · ');
}

function LessonRow({ lesson }: { lesson: TimeSlot }) {
  const qc = useQueryClient();
  const [isAsking, setIsAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteTimeSlot(lesson.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLASSES_KEYS.all }),
  });
  const when = `${dayName(lesson.dayOfWeek)} · ${lesson.periodStart}–${lesson.periodEnd}`;

  return (
    <View
      style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.paper[100] }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[900] }}>{when}</Text>
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>{describe(lesson)}</Text>
        </View>
        <Pressable
          onPress={() => setIsAsking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Supprimer le créneau ${lesson.subject}, ${when}`}
          hitSlop={8}
        >
          <Text style={{ color: colors.status.danger500, fontWeight: '600', fontSize: 13 }}>
            Suppr.
          </Text>
        </Pressable>
      </View>
      <Refusal error={remove.error} />
      <ConfirmDialog
        visible={isAsking}
        title="Supprimer ce créneau ?"
        message={`${when} (${lesson.subject})`}
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setIsAsking(false) })}
        onCancel={() => setIsAsking(false)}
      />
    </View>
  );
}
