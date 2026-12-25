'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ClassDayFilter, type ClassDay } from '@/components/attendance/class-day-filter';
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
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useToast } from '@/lib/ui/use-toast';
import { DayEntries } from './day-entries';
import { GroupEntry } from './group-entry';
import { useGroupEntry } from './use-group-entry';

/** The journal of the staff, day by day: to read, to complete, to fill for a whole class. */
export function StaffJournal() {
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const { groups, defaultClassId = '', ...classes } = useClassChoices();
  const tClasses = useSchoolTexts('classes');

  if (classes.isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (classes.isError) {
    return <ErrorRetry message={tClasses('notLoaded')} onRetry={classes.refetch} />;
  }
  return <DayJournal groups={groups} defaultClassId={isTeacher ? defaultClassId : ''} />;
}

function DayJournal({ groups, defaultClassId }: { groups: ClassGroup[]; defaultClassId: string }) {
  const t = useSchoolTexts('journal');
  const tStudents = useSchoolTexts('students');
  const timeZone = useSchoolTimeZone();
  // Until a day is chosen it is today, also in a tab left open since yesterday.
  const [chosen, setChosen] = useState<Partial<ClassDay>>({});
  const today = isoDateIn(timeZone);
  const { classId = defaultClassId, date = today } = chosen;
  const [isFilling, setFilling] = useState(false);
  const [writing, setWriting] = useState<{ entry?: DailyLog } | null>(null);
  const group = useGroupEntry(classId, date, isFilling);
  useUnsavedChanges(group.unsavedCount > 0, group.isSaving);

  const see = (change: Partial<ClassDay>) => setChosen({ ...chosen, ...change });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setWriting({})}>
              {t('addEntry')}
            </Button>
            <Button onClick={() => setFilling(!isFilling)}>
              {t(isFilling ? 'seeEntries' : 'fill')}
            </Button>
          </div>
        }
      />
      <ClassDayFilter
        classId={classId}
        date={date}
        groups={groups}
        latest={today}
        noClass={tStudents('allClasses')}
        disabled={group.isSaving}
        unsavedCount={group.unsavedCount}
        question={t('changeQuestion')}
        onMove={see}
      />
      {isFilling ? (
        <GroupEntry key={classId} classId={classId} group={group} />
      ) : (
        <>
          {group.unsavedCount > 0 && (
            <p role="status" className="text-sm text-destructive">
              {t('unsavedIn', { where: t('fill') })}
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
          latest={today}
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
  latest,
  onSaved,
  onClose,
}: {
  entry?: DailyLog;
  day: string;
  latest: string;
  /** Receives the day of the entry: the page goes there, else it would seem not to be saved. */
  onSaved: (day: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations('journal');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const saving = useMutation({
    mutationFn: (writing: JournalWriting) => writeDailyLog(requireToken(token), writing),
    onSuccess: async ({ studentName }, { date }) => {
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      toast.success(t('entrySaved', { name: studentName }));
      onSaved(date);
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal
      open
      title={t(entry ? 'editEntry' : 'addEntry')}
      onClose={onClose}
      dismissible={false}
      isBusy={saving.isPending}
    >
      <DailyLogForm
        entry={entry}
        day={day}
        latest={latest}
        pending={saving.isPending}
        notSaved={<NotSaved what={t('entryNotSaved')} error={saving.error} />}
        onSubmit={save}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
