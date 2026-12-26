import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EmptyState, ErrorState, colors } from '@klasso/ui-mobile';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { NextPage } from '@/components/ui/next-page';
import { useJournalEntries, type DailyLogEntry } from '@/lib/api/journal';
import { formatLongDay } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { JournalCard } from './journal-card';
import { SPOTS } from '@/lib/illustrations';

/** The entries come from the latest day to the oldest. */
function byDay(entries: DailyLogEntry[]): [day: string, entries: DailyLogEntry[]][] {
  const days = [...new Set(entries.map((entry) => entry.date))];
  return days.map((day) => [day, entries.filter((entry) => entry.date === day)]);
}

export function DayTitle({ day }: { day: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginVertical: 8 }}
    >
      {asTitle(formatLongDay(day))}
    </Text>
  );
}

/** Read only: the last days of the children of a parent. */
export function FamilyJournal() {
  const { t } = useTranslation();
  const list = useJournalEntries({});

  if (list.isLoading) {
    return (
      <View style={{ gap: 10 }}>
        <CardSkeleton height={120} />
        <CardSkeleton height={120} />
      </View>
    );
  }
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
        <View key={day}>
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
