import { Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { EmptyView } from '@/components/ui/empty-view';
import { ErrorView } from '@/components/ui/error-view';
import { useJournalEntries, type DailyLogEntry } from '@/lib/api/journal';
import { formatLongDay } from '@/lib/api/school-day';
import { JournalCard } from './journal-card';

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
      {formatLongDay(day)}
    </Text>
  );
}

/** Read only: the last days of the children of a parent. */
export function FamilyJournal() {
  const { data: entries, isLoading, refetch, ...older } = useJournalEntries({});

  if (isLoading) {
    return (
      <View style={{ gap: 10 }}>
        <CardSkeleton height={120} />
        <CardSkeleton height={120} />
      </View>
    );
  }
  if (!entries) {
    return <ErrorView message="Impossible de charger le journal." onRetry={() => void refetch()} />;
  }
  if (entries.length === 0) {
    return (
      <EmptyView
        icon="📓"
        title="Le journal est encore vide"
        subtitle="Ce que l'équipe note sur les journées de vos enfants apparaîtra ici."
      />
    );
  }

  return (
    <View>
      {byDay(entries).map(([day, ofDay]) => (
        <View key={day}>
          <DayTitle day={day} />
          {ofDay.map((entry) => (
            <JournalCard key={entry.id} entry={entry} />
          ))}
        </View>
      ))}
      {older.hasNextPage ? (
        <Button
          label="Voir les jours précédents"
          variant="secondary"
          loading={older.isFetchingNextPage}
          onPress={() => void older.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}
