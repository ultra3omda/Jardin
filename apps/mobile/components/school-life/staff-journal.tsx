import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, ConfirmDialog, Picker, colors, type PickerOption } from '@klasso/ui-mobile';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { EmptyView } from '@/components/ui/empty-view';
import { ErrorView } from '@/components/ui/error-view';
import { useClassChoices } from '@/lib/api/class-choices';
import {
  JOURNAL_KEY,
  deleteDailyLog,
  useJournalEntries,
  useJournalEntry,
  type DailyLogEntry,
} from '@/lib/api/journal';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { DayField } from './day-field';
import { DayTitle } from './family-journal';
import { GroupJournalSheet } from './group-journal-sheet';
import { JournalCard } from './journal-card';
import { JournalComposer } from './journal-composer';

const ALL_CLASSES: PickerOption = { value: '', label: 'Toutes les classes' };

/** The journal of the staff, day by day: to read, to complete, to fill for a whole class. */
export function StaffJournal() {
  const { options, ownClassId, isLoading, isError, refetch } = useClassChoices();
  if (isLoading) return <CardSkeleton height={120} />;
  if (isError) {
    return (
      <ErrorView message="Impossible de charger les classes." onRetry={() => void refetch()} />
    );
  }
  return <DayJournal classes={options} ownClassId={ownClassId} />;
}

function DayJournal({ classes, ownClassId }: { classes: PickerOption[]; ownClassId: string }) {
  const timeZone = useSchoolTimeZone();
  // Until a day is chosen it is today, also in an app left open since yesterday.
  const [chosen, setChosen] = useState<{ classId?: string; day?: string }>({});
  const { classId = ownClassId, day = isoDateIn(timeZone) } = chosen;
  const [writing, setWriting] = useState<{ entry?: DailyLogEntry } | null>(null);
  const [isFilling, setFilling] = useState(false);

  const see = (next: string) => setChosen({ ...chosen, day: next });

  return (
    <View>
      <Picker
        label="Classe"
        value={classId}
        onChange={(next) => setChosen({ ...chosen, classId: next })}
        options={[...classes, ALL_CLASSES]}
      />
      <DayField day={day} onDay={see} />

      <View style={{ gap: 10, marginBottom: 12 }}>
        {classId ? (
          <Button label="Remplir pour la classe" onPress={() => setFilling(true)} />
        ) : (
          <Text style={{ fontSize: 13, color: colors.ink[500] }}>
            Choisissez une classe pour la remplir en une fois.
          </Text>
        )}
        <Button label="Ajouter une entrée" variant="secondary" onPress={() => setWriting({})} />
      </View>

      <DayEntries
        classId={classId}
        day={day}
        onEdit={(entry) => setWriting({ entry })}
        onSeeDay={see}
      />

      {writing ? (
        <JournalComposer
          visible
          entry={writing.entry}
          day={day}
          onSaved={see}
          onClose={() => setWriting(null)}
        />
      ) : null}
      {isFilling ? (
        <GroupJournalSheet classId={classId} day={day} onClose={() => setFilling(false)} />
      ) : null}
    </View>
  );
}

interface DayEntriesProps {
  /** Empty for all the classes. */
  classId: string;
  day: string;
  onEdit: (entry: DailyLogEntry) => void;
  onSeeDay: (day: string) => void;
}

/** What is written about the children for one day. */
function DayEntries({ classId, day, onEdit, onSeeDay }: DayEntriesProps) {
  const [removing, setRemoving] = useState<DailyLogEntry | null>(null);
  const {
    data: entries,
    isLoading,
    refetch,
    ...others
  } = useJournalEntries({ classId, date: day });

  if (isLoading) return <CardSkeleton height={120} />;
  if (!entries) {
    return <ErrorView message="Impossible de charger le journal." onRetry={() => void refetch()} />;
  }
  if (entries.length === 0) {
    return <NothingThatDay classId={classId} day={day} onSeeDay={onSeeDay} />;
  }

  return (
    <View>
      <DayTitle day={day} />
      {entries.map((entry) => (
        <JournalCard
          key={entry.id}
          entry={entry}
          actions={
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button
                label="Modifier"
                accessibilityLabel={`Modifier : ${entry.studentName}`}
                variant="secondary"
                onPress={() => onEdit(entry)}
              />
              <Button
                label="Supprimer"
                accessibilityLabel={`Supprimer : ${entry.studentName}`}
                variant="ghost"
                onPress={() => setRemoving(entry)}
              />
            </View>
          }
        />
      ))}
      {others.hasNextPage ? (
        <Button
          label="Voir les entrées suivantes"
          variant="secondary"
          loading={others.isFetchingNextPage}
          onPress={() => void others.fetchNextPage()}
        />
      ) : null}
      {removing ? <RemoveEntry entry={removing} onClose={() => setRemoving(null)} /> : null}
    </View>
  );
}

/** An empty day is usual on Sundays and holidays: leads to the last one that is written. */
function NothingThatDay({ classId, day, onSeeDay }: Omit<DayEntriesProps, 'onEdit'>) {
  const { data: latest } = useJournalEntry({ classId });
  return (
    <View>
      <EmptyView icon="📓" title={`Rien n'est noté pour le ${formatLongDay(day)}`} />
      {latest && latest.date !== day ? (
        <Button
          label={`Voir le ${formatLongDay(latest.date)}`}
          variant="secondary"
          onPress={() => onSeeDay(latest.date)}
        />
      ) : null}
    </View>
  );
}

function RemoveEntry({ entry, onClose }: { entry: DailyLogEntry; onClose: () => void }) {
  const queryClient = useQueryClient();
  const removal = useMutation({
    mutationFn: () => deleteDailyLog(entry.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: JOURNAL_KEY });
      onClose();
    },
  });
  const about = `${entry.studentName}, ${formatLongDay(entry.date)}`;
  return (
    <ConfirmDialog
      visible
      title="Supprimer cette entrée ?"
      message={
        removal.error
          ? `L'entrée n'est pas supprimée. ${removal.error.message}`
          : `${about} : les parents ne la verront plus.`
      }
      confirmLabel="Supprimer"
      destructive
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={onClose}
    />
  );
}
