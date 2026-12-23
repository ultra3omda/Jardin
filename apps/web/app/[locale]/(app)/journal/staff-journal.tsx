'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  ClassDayFilter,
  unsavedText,
  type ClassDay,
} from '@/components/attendance/class-day-filter';
import { CrudModal } from '@/components/crud/crud-modal';
import { DailyLogForm } from '@/components/crud/daily-log-form';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClassChoices, useSchoolTimeZone, type ClassGroup } from '@/lib/api/classroom';
import { writeDailyLog, type DailyLog, type JournalWriting } from '@/lib/api/journal';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useToast } from '@/lib/ui/use-toast';
import { DayEntries } from './day-entries';
import { GroupEntry } from './group-entry';
import { useGroupEntry } from './use-group-entry';

/** The journal of the staff, day by day: to read, to complete, to fill for a whole class. */
export function StaffJournal() {
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const { groups, defaultClassId = '', ...classes } = useClassChoices();

  if (classes.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (classes.isError) {
    return <ErrorRetry message="Impossible de charger les classes." onRetry={classes.refetch} />;
  }
  return <DayJournal groups={groups} defaultClassId={isTeacher ? defaultClassId : ''} />;
}

function DayJournal({ groups, defaultClassId }: { groups: ClassGroup[]; defaultClassId: string }) {
  const timeZone = useSchoolTimeZone();
  // Until a day is chosen it is today, also in a tab left open since yesterday.
  const [chosen, setChosen] = useState<Partial<ClassDay>>({});
  const { classId = defaultClassId, date = isoDateIn(timeZone) } = chosen;
  const [isFilling, setFilling] = useState(false);
  const [writing, setWriting] = useState<{ entry?: DailyLog } | null>(null);
  const group = useGroupEntry(classId, date, isFilling);
  useUnsavedChanges(group.unsavedCount > 0);

  const see = (change: Partial<ClassDay>) => setChosen({ ...chosen, ...change });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Journal quotidien"
        description="Repas, sieste, activités et photos : ce que les parents lisent de la journée."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setWriting({})}>
              Ajouter une entrée
            </Button>
            <Button variant="accent" onClick={() => setFilling(!isFilling)}>
              {isFilling ? 'Voir les entrées' : 'Remplir pour la classe'}
            </Button>
          </div>
        }
      />
      <ClassDayFilter
        classId={classId}
        date={date}
        groups={groups}
        noClass="Toutes les classes"
        disabled={group.isSaving}
        unsavedCount={group.unsavedCount}
        question="Changer sans enregistrer le journal ?"
        onMove={see}
      />
      {isFilling ? (
        <GroupEntry key={classId} classId={classId} group={group} />
      ) : (
        <>
          {group.unsavedCount > 0 && (
            <p role="status" className="text-sm text-destructive">
              {unsavedText(group.unsavedCount)} dans « Remplir pour la classe ».
            </p>
          )}
          <DayEntries
            key={`${classId}/${date}`}
            classId={classId}
            date={date}
            onEdit={(entry) => setWriting({ entry })}
            onSeeDay={(day) => see({ date: day })}
          />
        </>
      )}
      {writing && (
        <EntryDialog
          entry={writing.entry}
          day={date}
          onSaved={(day) => {
            see({ date: day });
            setWriting(null);
          }}
          onClose={() => setWriting(null)}
        />
      )}
    </div>
  );
}

function EntryDialog({
  entry,
  day,
  onSaved,
  onClose,
}: {
  entry?: DailyLog;
  day: string;
  /** Receives the day of the entry: the page goes there, else it would seem not to be saved. */
  onSaved: (day: string) => void;
  onClose: () => void;
}) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const saving = useMutation({
    mutationFn: (writing: JournalWriting) => writeDailyLog(requireToken(token), writing),
    onSuccess: async ({ studentName }, { date }) => {
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      toast.success(`Entrée enregistrée : ${studentName}.`);
      onSaved(date);
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal
      open
      title={entry ? "Modifier l'entrée" : 'Ajouter une entrée'}
      onClose={onClose}
      dismissible={false}
    >
      <DailyLogForm
        entry={entry}
        day={day}
        pending={saving.isPending}
        notSaved={<NotSaved what="L'entrée n'est pas enregistrée." error={saving.error} />}
        onSubmit={save}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
