import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { Button, Card, ConfirmDialog, Text } from '@klasso/ui-mobile';
import { DeleteButton } from '@/components/lists/delete-button';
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
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="cardTitle">{name}</Text>
          <Text variant="hint" tone="muted">
            {level} · {t('students.count', { count: studentCount })}
          </Text>
        </View>
        {/* Drawn at the corner of the card, with the room of a finger around it. */}
        <View style={{ marginTop: -12, marginEnd: -12 }}>
          <DeleteButton
            label={t('common.actionOn', { action: t('common.delete'), what: name })}
            onPress={() => setIsAsking(true)}
          />
        </View>
      </View>
      <Refusal error={remove.error} />
      <View style={{ gap: 8, marginTop: 12 }}>
        <Button
          label={t('classes.assignTeacher')}
          variant="secondary"
          accessibilityLabel={t('classes.assignTeacherTo', { name })}
          onPress={onAssign}
        />
        <Button
          label={t('schedule.title')}
          variant="secondary"
          accessibilityLabel={t('schedule.of', whose(name))}
          onPress={onSchedule}
        />
      </View>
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
    </Card>
  );
}

function useRemoveClass(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => deleteClass(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLASSES_KEYS.all }),
  });
}
