import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, ConfirmDialog, colors, fonts, radius } from '@klasso/ui-mobile';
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
  const [isAsking, setIsAsking] = useState(false);
  const archive = useArchiving(deleteStudent, student);
  const name = `${student.firstName} ${student.lastName}`;

  return (
    <View className="flex-1">
      <Pressable
        onPress={() => setIsAsking(true)}
        className="items-center rounded-xl border border-rose-200 bg-rose-50 py-3"
        accessibilityRole="button"
        accessibilityLabel="Archiver l'élève"
      >
        <Text className="text-base font-semibold text-rose-600">Archiver</Text>
      </Pressable>
      <Refusal error={archive.error} />
      <ConfirmDialog
        visible={isAsking}
        title={`Archiver ${name} ?`}
        message="La fiche quitte toutes les listes. Rien n'est effacé : vous pourrez la restaurer à tout moment avec le filtre « Archivés » de la liste des élèves."
        confirmLabel="Archiver"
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
        Cette fiche est archivée : elle ne figure plus dans les listes.
      </Text>
      {canRestore ? (
        <Button
          label="Restaurer"
          variant="secondary"
          loading={restore.isPending}
          onPress={() => restore.mutate()}
        />
      ) : null}
      <Refusal error={restore.error} />
    </View>
  );
}

/** Why the school did not do it, in the words of the server. */
function Refusal({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ marginTop: 8, fontSize: 13, fontFamily: fonts.body, color: colors.status.danger500 }}
    >
      {error.message}
    </Text>
  );
}
