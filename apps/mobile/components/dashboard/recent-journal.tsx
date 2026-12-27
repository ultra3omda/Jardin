import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { Written } from '@/components/ui/written';
import type { DailyLogEntry } from '@/lib/api/journal';
import { formatDay } from '@/lib/api/school-day';
import { useJournal } from '@/lib/api/school-life';
import { SectionCard } from './section-card';

/** The last lines that the team wrote about the children. Nothing when it wrote none. */
export function RecentJournal() {
  const { t } = useTranslation();
  const { data, isError, refetch } = useJournal();
  const entries = data?.items ?? [];
  const isMissing = isError && !data;
  if (entries.length === 0 && !isMissing) return null;
  return (
    <SectionCard
      title={t('journal.title')}
      link={{ label: t('home.journal.view'), route: '/(app)/life' }}
    >
      {isMissing ? (
        <ChoicesNotLoaded message={t('journal.notLoaded')} onRetry={() => void refetch()} />
      ) : (
        entries.map((entry) => <JournalLine key={entry.id} entry={entry} />)
      )}
    </SectionCard>
  );
}

function JournalLine({ entry }: { entry: DailyLogEntry }) {
  return (
    <View
      accessible
      style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: semantic.hairline }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {entry.studentName}
        </Text>
        <Text variant="hint" tone="muted">
          {formatDay(entry.date)}
        </Text>
      </View>
      {entry.generalNote ? (
        <Written variant="hint" tone="muted" numberOfLines={2}>
          {entry.generalNote}
        </Written>
      ) : null}
    </View>
  );
}
