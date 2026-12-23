import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, ConfirmDialog, colors, fonts, radius } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { deleteStudent, restoreStudent, type StudentFile } from '@/lib/api/students';

/** Changes whether a pupil is in the archive; the lists and the counts of the classes follow. */
function useArchiving(action: (id: string) => Promise<unknown>, student: StudentFile) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => action(student.id),
    onSuccess: () =>
      Promise.all(
        [['student', student.id], ['students'], ['classes']].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function ArchiveButton({ student }: { student: StudentFile }) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const archive = useArchiving(deleteStudent, student);
  const name = `${student.firstName} ${student.lastName}`;

  return (
    <View style={{ flex: 1 }}>
      <Button
        label={t('common.archive')}
        variant="secondary"
        accessibilityLabel={t('students.archive')}
        onPress={() => setIsAsking(true)}
      />
      <Refusal error={archive.error} />
      <ConfirmDialog
        visible={isAsking}
        title={t('students.archiveQuestion', { name })}
        message={t('students.archiveText', { filter: t('students.archived') })}
        confirmLabel={t('common.archive')}
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(undefined, { onSettled: () => setIsAsking(false) })}
        onCancel={() => setIsAsking(false)}
      />
    </View>
  );
}

export function ArchivedNotice({
  student,
  canRestore,
}: {
  student: StudentFile;
  canRestore: boolean;
}) {
  const { t } = useTranslation();
  const restore = useArchiving(restoreStudent, student);
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: 12,
        marginBottom: 16,
        padding: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.ambre[100],
        backgroundColor: colors.ambre[50],
      }}
    >
      <Text style={{ fontSize: 14, fontFamily: fonts.body, color: colors.ink[900] }}>
        {t('students.archivedNotice')}
      </Text>
      {canRestore ? (
        <Button
          label={t('students.restore')}
          variant="secondary"
          loading={restore.isPending}
          onPress={() => restore.mutate()}
        />
      ) : null}
      <Refusal error={restore.error} />
    </View>
  );
}
