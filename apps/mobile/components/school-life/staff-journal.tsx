import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  Button,
  EmptyState,
  ErrorState,
  Picker,
  colors,
  type PickerOption,
} from '@klasso/ui-mobile';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { NextPage } from '@/components/ui/next-page';
import { useClassChoices } from '@/lib/api/class-choices';
import {
  JOURNAL_KEY,
  deleteDailyLog,
  useJournalEntries,
  useJournalEntry,
  type DailyLogEntry,
} from '@/lib/api/journal';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { ConfirmedAction } from './confirmed-action';
import { DayField } from './day-field';
import { DayTitle } from './family-journal';
import { GroupJournalSheet } from './group-journal-sheet';
import { JournalCard } from './journal-card';
import { JournalComposer } from './journal-composer';
import { SPOTS } from '@/lib/illustrations';

/** The journal of the staff, day by day: to read, to complete, to fill for a whole class. */
export function StaffJournal() {
  const { t } = useTranslation();
  const { options, ownClassId, isLoading, isError, refetch } = useClassChoices();
  if (isLoading) return <CardSkeleton height={120} />;
  if (isError) {
    return <ErrorState message={t('fields.classesNotLoaded')} onRetry={() => void refetch()} />;
  }
  return <DayJournal classes={options} ownClassId={ownClassId} />;
}

function DayJournal({ classes, ownClassId }: { classes: PickerOption[]; ownClassId: string }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  // Until a day is chosen it is today, also in an app left open since yesterday.
  const [chosen, setChosen] = useState<{ classId?: string; day?: string }>({});
  const today = isoDateIn(timeZone);
  const { classId = ownClassId, day = today } = chosen;
  const [writing, setWriting] = useState<{ entry?: DailyLogEntry } | null>(null);
  const [isFilling, setFilling] = useState(false);

  const see = (next: string) => setChosen({ ...chosen, day: next });

  return (
    <View>
      <Picker
        label={t('fields.class')}
        value={classId}
        onChange={(next) => setChosen({ ...chosen, classId: next })}
        options={[...classes, { value: '', label: t('classes.all') }]}
      />
      <DayField day={day} latest={today} onDay={see} />

      <View style={{ gap: 10, marginBottom: 12 }}>
        {classId ? (
          <Button label={t('journal.fill')} onPress={() => setFilling(true)} />
        ) : (
          <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('journal.fillHint')}</Text>
        )}
        <Button label={t('journal.addEntry')} variant="secondary" onPress={() => setWriting({})} />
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
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<DailyLogEntry | null>(null);
  const list = useJournalEntries({ classId, date: day });

  if (list.isLoading) return <CardSkeleton height={120} />;
  if (!list.data) {
    return <ErrorState message={t('journal.notLoaded')} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    return <NothingThatDay classId={classId} day={day} onSeeDay={onSeeDay} />;
  }

  return (
    <View>
      <DayTitle day={day} />
      {list.data.items.map((entry) => (
        <JournalCard
          key={entry.id}
          entry={entry}
          actions={
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button
                label={t('common.edit')}
                accessibilityLabel={t('common.labelled', {
                  label: t('common.edit'),
                  value: entry.studentName,
                })}
                variant="secondary"
                onPress={() => onEdit(entry)}
              />
              <Button
                label={t('common.delete')}
                accessibilityLabel={t('common.labelled', {
                  label: t('common.delete'),
                  value: entry.studentName,
                })}
                variant="ghost"
                onPress={() => setRemoving(entry)}
              />
            </View>
          }
        />
      ))}
      <NextPage label={t('journal.nextEntries')} list={list} />
      {removing ? (
        <ConfirmedAction
          title={t('journal.removeQuestion')}
          message={t('journal.removeText', {
            about: listOf([removing.studentName, formatLongDay(removing.date)]),
          })}
          confirmLabel={t('common.delete')}
          destructive
          act={() => deleteDailyLog(removing.id)}
          outdates={JOURNAL_KEY}
          notDone={t('journal.notRemoved')}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}

/** An empty day is usual on Sundays and holidays: leads to the last one that is written. */
function NothingThatDay({ classId, day, onSeeDay }: Omit<DayEntriesProps, 'onEdit'>) {
  const { t } = useTranslation();
  const { data: latest } = useJournalEntry({ classId });
  return (
    <View>
      <EmptyState
        picture={SPOTS['journal-en-attente']}
        title={t('journal.nothingOn', { day: formatLongDay(day) })}
      />
      {latest && latest.date !== day ? (
        <Button
          label={t('journal.seeDay', { day: formatLongDay(latest.date) })}
          variant="secondary"
          onPress={() => onSeeDay(latest.date)}
        />
      ) : null}
    </View>
  );
}
