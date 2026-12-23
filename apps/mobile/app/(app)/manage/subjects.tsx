import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, colors } from '@klasso/ui-mobile';
import { SubjectCard } from '@/components/subjects/subject-card';
import { SubjectSheet } from '@/components/subjects/subject-sheet';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import {
  deleteSubject,
  SUBJECTS_KEY,
  updateSubject,
  useSubjects,
  type Subject,
} from '@/lib/api/subjects';

/** What is open over the list. */
type Task = { kind: 'write'; subject: Subject | null } | { kind: 'remove'; subject: Subject };

/** The subjects the school teaches, with their weight in the averages. */
export default function ManageSubjectsScreen() {
  const { data, isLoading, refetch } = useSubjects();
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !data ? (
          <ErrorState
            message="Impossible de charger les matières."
            onRetry={() => void refetch()}
          />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="book-outline"
            title="Aucune matière"
            description="Ajoutez-en une avec le bouton +."
          />
        ) : (
          data.items.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onEdit={() => setTask({ kind: 'write', subject })}
              onRemove={() => setTask({ kind: 'remove', subject })}
            />
          ))
        )}
      </ScrollView>

      <Fab
        label="Nouvelle matière"
        extended
        onPress={() => setTask({ kind: 'write', subject: null })}
      />

      {task?.kind === 'write' ? <SubjectSheet subject={task.subject} onClose={close} /> : null}
      {task?.kind === 'remove' ? <RemoveSubject subject={task.subject} onClose={close} /> : null}
    </View>
  );
}

/** Deletes a subject that nothing uses; archives one that has tests or homework. */
function RemoveSubject({ subject, onClose }: { subject: Subject; onClose: () => void }) {
  const { id, name, isUsed } = subject;
  return isUsed ? (
    <DeleteDialog
      action="archive"
      title={`Archiver « ${name} » ?`}
      consequence="Elle ne sera plus proposée pour les évaluations et les devoirs, ni rattachée à des enseignants. Ses notes sont gardées et comptent toujours dans les moyennes."
      remove={() => updateSubject(id, { archived: true })}
      refresh={[SUBJECTS_KEY]}
      onClose={onClose}
    />
  ) : (
    <DeleteDialog
      title={`Supprimer « ${name} » ?`}
      consequence="Aucune évaluation ni aucun devoir ne s'en sert. La suppression est définitive."
      remove={() => deleteSubject(id)}
      refresh={[SUBJECTS_KEY]}
      onClose={onClose}
    />
  );
}
