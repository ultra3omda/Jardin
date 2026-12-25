import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { ConfirmDialog, colors, radius } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { CLASSES_KEYS, deleteClass, type ClassSummary } from '@/lib/api/classes';

interface ManagedClassCardProps {
  schoolClass: ClassSummary;
  onAssign: () => void;
  onSchedule: () => void;
}

/** A class, with what the direction can do with it. */
export function ManagedClassCard({ schoolClass, onAssign, onSchedule }: ManagedClassCardProps) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const remove = useRemoveClass(schoolClass.id);
  const { name, level, studentCount = 0 } = schoolClass;

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{name}</Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
            {level} · {t('students.count', { count: studentCount })}
          </Text>
        </View>
        <Pressable
          onPress={() => setIsAsking(true)}
          accessibilityRole="button"
          accessibilityLabel={t('common.actionOn', { action: t('common.delete'), what: name })}
          hitSlop={8}
        >
          <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
            {t('common.delete')}
          </Text>
        </Pressable>
      </View>
      <Refusal error={remove.error} />
      <CardButton
        label={t('classes.assignTeacher')}
        name={t('classes.assignTeacherTo', { name })}
        isMain
        onPress={onAssign}
      />
      <CardButton
        label={t('schedule.title')}
        name={t('schedule.of', whose(name))}
        onPress={onSchedule}
      />
      <ConfirmDialog
        visible={isAsking}
        title={t('common.deleteQuestion', { name })}
        message={t('classes.goesWith')}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setIsAsking(false) })}
        onCancel={() => setIsAsking(false)}
      />
    </View>
  );
}

function useRemoveClass(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => deleteClass(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLASSES_KEYS.all }),
  });
}

interface CardButtonProps {
  label: string;
  /** What is announced: the same button is on every card. */
  name: string;
  isMain?: boolean;
  onPress: () => void;
}

function CardButton({ label, name, isMain, onPress }: CardButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={{
        marginTop: isMain ? 12 : 8,
        paddingVertical: 9,
        borderRadius: radius.md,
        backgroundColor: isMain ? colors.ambre[50] : colors.paper[100],
        borderWidth: 1,
        borderColor: isMain ? colors.ambre[100] : colors.line,
        alignItems: 'center',
      }}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '700',
          color: isMain ? colors.ambre[700] : colors.ink[900],
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
