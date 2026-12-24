import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import type { DailyLogEntry } from '@/lib/api/journal';
import { formatDay } from '@/lib/api/school-day';
import { useJournal } from '@/lib/api/school-life';
import { SectionCard } from './section-card';

/** The last lines that the team wrote about the children. Nothing when it wrote none. */
export function RecentJournal() {
  const { data, isError, refetch } = useJournal();
  const entries = data?.items ?? [];
  const isMissing = isError && !data;
  if (entries.length === 0 && !isMissing) return null;
  return (
    <SectionCard title="Journal" link={{ label: 'Voir le journal', route: '/(app)/life' }}>
      {isMissing ? (
        <ChoicesNotLoaded
          message="Impossible de charger le journal."
          onRetry={() => void refetch()}
        />
      ) : (
        entries.map((entry, index) => (
          <JournalLine key={entry.id} entry={entry} isFirst={index === 0} />
        ))
      )}
    </SectionCard>
  );
}

function JournalLine({ entry, isFirst }: { entry: DailyLogEntry; isFirst: boolean }) {
  return (
    <View
      accessible
      style={{
        paddingVertical: 8,
        borderTopWidth: isFirst ? 0 : 1,
        borderTopColor: colors.line,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.ink[900] }}>
          {entry.studentName}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{formatDay(entry.date)}</Text>
      </View>
      {entry.generalNote ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }} numberOfLines={2}>
          {entry.generalNote}
        </Text>
      ) : null}
    </View>
  );
}
