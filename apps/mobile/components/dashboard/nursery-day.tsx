import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Skeleton, colors, radius } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { JournalCard } from '@/components/school-life/journal-card';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { useJournalEntry } from '@/lib/api/journal';
import type { MyChild } from '@/lib/api/parent';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { FigureGrid } from './figure-grid';
import { SectionTitle } from './section-title';

interface NurseryDayProps {
  overview: DashboardOverview;
  pupils: MyChild[];
}

/** How the day of each child goes at the nursery, as far as it is told. */
export function NurseryDay({ overview, pupils }: NurseryDayProps) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const day = overview.today ?? isoDateIn(timeZone);
  return (
    <>
      <SectionTitle>{t('common.today')}</SectionTitle>
      <FigureGrid role="PARENT" school="KINDERGARTEN" overview={overview} />
      <SectionTitle>{t('home.journal.title')}</SectionTitle>
      {pupils.map((pupil) => (
        <ChildDay key={pupil.id} pupil={pupil} day={day} />
      ))}
    </>
  );
}

function ChildDay({ pupil: { id, firstName, lastName }, day }: { pupil: MyChild; day: string }) {
  const { t } = useTranslation();
  const { data: entry, isError, refetch } = useJournalEntry({ studentId: id, date: day });
  if (entry) return <JournalCard entry={entry} />;

  const isLoading = entry === undefined && !isError;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
        gap: 6,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {`${firstName} ${lastName}`}
      </Text>
      {isLoading ? <Skeleton width="70%" /> : null}
      {entry === null ? (
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('home.journal.notYet')}</Text>
      ) : null}
      {isError && entry === undefined ? (
        <ChoicesNotLoaded message={t('journal.notLoaded')} onRetry={() => void refetch()} />
      ) : null}
    </View>
  );
}
