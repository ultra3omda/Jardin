import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatusChip, Text, semantic } from '@klasso/ui-mobile';
import type { DashboardAbsentStudent, DashboardOverview } from '@/lib/api/dashboard';
import { SectionCard } from './section-card';

/** The columns of the register, each with the value of the database that gives its meaning. */
const REGISTER = [
  { column: 'present', status: 'PRESENT' },
  { column: 'absent', status: 'ABSENT' },
  { column: 'late', status: 'LATE' },
  { column: 'excused', status: 'EXCUSED' },
] as const;

/** A name is read at arm's length (MASTER.md § 3). */
const ROW_HEIGHT = 56;

/** Who is at school today, once a register is called: the count by status, then the names. */
export function RegisterCard({ overview }: { overview: DashboardOverview }) {
  const { t } = useTranslation();
  const { attendanceTaken, todayAttendance, absentStudents } = overview;
  if (!attendanceTaken) {
    return (
      <SectionCard title={t('home.register.title')}>
        <Text tone="muted">{t('home.register.notCalled')}</Text>
      </SectionCard>
    );
  }

  const missing =
    (todayAttendance.absent ?? 0) + (todayAttendance.late ?? 0) + (todayAttendance.excused ?? 0);
  const others = missing - absentStudents.length;
  return (
    <SectionCard title={t('home.register.title')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
        {REGISTER.map(({ column, status }) => (
          <Count
            key={column}
            status={status}
            label={t(`home.register.${column}`)}
            value={todayAttendance[column] ?? 0}
          />
        ))}
      </View>
      {absentStudents.map((pupil, index) => (
        <MissingPupil key={index} pupil={pupil} />
      ))}
      {others > 0 ? (
        <Text variant="hint" tone="muted" style={{ marginTop: 8 }}>
          {t('home.register.otherPupils', { count: others })}
        </Text>
      ) : null}
    </SectionCard>
  );
}

function MissingPupil({ pupil }: { pupil: DashboardAbsentStudent }) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      style={{
        minHeight: ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: semantic.hairline,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle" numberOfLines={1}>
          {pupil.name}
        </Text>
        <Text variant="hint" tone="muted" numberOfLines={1}>
          {pupil.className ?? t('children.noClass')}
        </Text>
      </View>
      <StatusChip
        domain="attendance"
        value={pupil.status}
        label={t(`rollCall.status.${pupil.status}`)}
        style={{ alignSelf: 'center' }}
      />
    </View>
  );
}

interface CountProps {
  status: (typeof REGISTER)[number]['status'];
  label: string;
  value: number;
}

/** How many are in a state: the chip of the state, and its figure beside the word. */
function Count({ status, label, value }: CountProps) {
  const { t } = useTranslation();
  const said = t('common.labelled', { label, value });
  // Nobody late is nothing to watch: a count of zero keeps its word and loses its colour.
  if (value === 0) return <StatusChip role="neutral" label={said} />;
  return <StatusChip domain="attendance" value={status} label={said} />;
}
