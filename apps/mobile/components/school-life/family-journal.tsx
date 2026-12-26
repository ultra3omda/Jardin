import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, EmptyState, ErrorState, Text, useDelayedFlag } from '@klasso/ui-mobile';
import { NextPage } from '@/components/ui/next-page';
import { useJournalEntries, type DailyLogEntry } from '@/lib/api/journal';
import { formatLongDay } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { SPOTS } from '@/lib/illustrations';
import { DayThreadSkeleton } from './day-thread';
import { JournalCard } from './journal-card';

/** The entries come from the latest day to the oldest. */
function byDay(entries: DailyLogEntry[]): [day: string, entries: DailyLogEntry[]][] {
  const days = [...new Set(entries.map((entry) => entry.date))];
  return days.map((day) => [day, entries.filter((entry) => entry.date === day)]);
}

/** The day in full, above what happened in it: « Vendredi 25 décembre 2026 ». */
export function DayTitle({ day }: { day: string }) {
  return (
    <Text variant="section" accessibilityRole="header" style={{ marginBottom: 12 }}>
      {asTitle(formatLongDay(day))}
    </Text>
  );
}

/** While the journal is read: the shape of a day. Nothing for a wait too short to be seen. */
export function JournalSkeleton() {
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <Card>
      <DayThreadSkeleton />
    </Card>
  );
}

/** Read only: the last days of the children of a parent, the latest first. */
export function FamilyJournal() {
  const { t } = useTranslation();
  const list = useJournalEntries({});

  if (list.isLoading) return <JournalSkeleton />;
  if (!list.data) {
    return <ErrorState message={t('journal.notLoaded')} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    return (
      <EmptyState
        picture={SPOTS['premiere-journee']}
        title={t('journal.none')}
        description={t('journal.noneForParents')}
      />
    );
  }

  return (
    <View>
      {byDay(list.data.items).map(([day, ofDay]) => (
        <View key={day} style={{ marginBottom: 16 }}>
          <DayTitle day={day} />
          {ofDay.map((entry) => (
            <JournalCard key={entry.id} entry={entry} />
          ))}
        </View>
      ))}
      <NextPage label={t('journal.earlier')} list={list} />
    </View>
  );
}
