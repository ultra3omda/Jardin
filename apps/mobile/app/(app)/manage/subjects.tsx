import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, Skeleton, semantic } from '@klasso/ui-mobile';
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
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Keeps the last subject above the floating button. */
const ROOM_FOR_BUTTON = 96;
/** A subject on its way: its name, and what can be done with it. */
const CARD_HEIGHT = 96;

/** What is open over the list. */
type Task = { kind: 'write'; subject: Subject | null } | { kind: 'remove'; subject: Subject };

/** The subjects the school teaches, with their weight in the averages. */
export default function ManageSubjectsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useSubjects();
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);
  const refreshControl = useRefreshControl(refetch);

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: ROOM_FOR_BUTTON }}
      >
        {isLoading ? (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={t('common.loading')}
            style={{ gap: 12 }}
          >
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={CARD_HEIGHT} shape="block" />
            ))}
          </View>
        ) : !data ? (
          <ErrorState message={t('fields.subjectsNotLoaded')} onRetry={() => void refetch()} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="book-outline"
            title={t('fields.noSubject')}
            description={t('subjects.addFirst')}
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
        label={t('subjects.new')}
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
  const { t } = useTranslation();
  const { id, isUsed } = subject;
  const name = t('common.quoted', { text: subject.name });
  return isUsed ? (
    <DeleteDialog
      action="archive"
      title={t('subjects.archiveQuestion', { name })}
      consequence={t('subjects.archiveText')}
      remove={() => updateSubject(id, { archived: true })}
      refresh={[SUBJECTS_KEY]}
      onClose={onClose}
    />
  ) : (
    <DeleteDialog
      title={t('common.deleteQuestion', { name })}
      consequence={t('subjects.removeText')}
      remove={() => deleteSubject(id)}
      refresh={[SUBJECTS_KEY]}
      onClose={onClose}
    />
  );
}
