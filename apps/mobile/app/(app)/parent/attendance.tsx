import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ViewStyle } from 'react-native';

import { StatusChip, Text, semantic, textVariants } from '@klasso/ui-mobile';
import { PagedCards } from '@/components/school-life/paged-cards';
import { WrittenText } from '@/components/ui/written-text';
import { useChildrenAttendance, type RecordedDay } from '@/lib/api/attendance';
import { formatLongDay } from '@/lib/api/school-day';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** What the roll calls said of the children of the parent, day after day. */
export default function ParentAttendanceScreen() {
  const { t } = useTranslation();
  const list = useChildrenAttendance();
  const refreshControl = useRefreshControl(list.refetch);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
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
        {(day) => <DayRow day={day} />}
      </PagedCards>
    </ScrollView>
  );
}

/** A parent's row (MASTER.md § 3). */
const ROW_HEIGHT = 64;

const ROW: ViewStyle = {
  minHeight: ROW_HEIGHT,
  justifyContent: 'center',
  paddingVertical: 12,
  borderBottomWidth: 1,
  borderBottomColor: semantic.hairline,
};

/** A day is read, not opened: it lies on the paper, under the one before. */
function DayRow({ day: { date, status, studentName, notes } }: { day: RecordedDay }) {
  const { t } = useTranslation();
  return (
    <View style={ROW}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {formatLongDay(date)}
        </Text>
        <StatusChip
          domain="attendance"
          value={status}
          label={t(`rollCall.status.${status}`)}
          style={{ alignSelf: 'center' }}
        />
      </View>
      <Text variant="hint" tone="muted">
        {studentName}
      </Text>
      {notes ? (
        <WrittenText style={[textVariants.hint, { color: semantic.text, marginTop: 8 }]}>
          {notes}
        </WrittenText>
      ) : null}
    </View>
  );
}
