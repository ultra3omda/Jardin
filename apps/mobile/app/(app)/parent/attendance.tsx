import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { PagedCards } from '@/components/school-life/paged-cards';
import { StatusChip } from '@/components/school-life/status-chip';
import { EntryCard } from '@/components/ui/entry-card';
import { WrittenText } from '@/components/ui/written-text';
import { ATTENDANCE_COLORS, useChildrenAttendance, type RecordedDay } from '@/lib/api/attendance';
import { formatLongDay } from '@/lib/api/school-day';

/** What the roll calls said of the children of the parent, day after day. */
export default function ParentAttendanceScreen() {
  const { t } = useTranslation();
  const list = useChildrenAttendance();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('rollCall.family.notLoaded')}
        empty={{
          icon: 'checkbox-outline',
          title: t('rollCall.family.none'),
          description: t('rollCall.family.noneText'),
        }}
        nextLabel={t('rollCall.family.earlier')}
      >
        {(day) => <DayCard day={day} />}
      </PagedCards>
    </ScrollView>
  );
}

function DayCard({ day: { date, status, studentName, notes } }: { day: RecordedDay }) {
  const { t } = useTranslation();
  return (
    <EntryCard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink[900] }}>
          {formatLongDay(date)}
        </Text>
        <StatusChip label={t(`rollCall.status.${status}`)} color={ATTENDANCE_COLORS[status]} />
      </View>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 4 }}>{studentName}</Text>
      {notes ? (
        <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 6 }}>
          {notes}
        </WrittenText>
      ) : null}
    </EntryCard>
  );
}
