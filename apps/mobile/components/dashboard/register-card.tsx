import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { DashboardAbsentStudent, DashboardOverview } from '@/lib/api/dashboard';
import { countOf } from '@/lib/dashboard/figures';
import { SectionCard } from './section-card';

const REGISTER = [
  { status: 'present', label: 'Présents', tint: 'rgba(5,150,105,0.10)', color: '#047857' },
  { status: 'absent', label: 'Absents', tint: 'rgba(239,68,68,0.10)', color: '#b91c1c' },
  { status: 'late', label: 'Retards', tint: 'rgba(217,119,6,0.10)', color: '#92400e' },
  { status: 'excused', label: 'Excusés', tint: 'rgba(71,85,105,0.10)', color: '#475569' },
] as const;

const STATUS: Record<DashboardAbsentStudent['status'], string> = {
  ABSENT: 'Absent',
  LATE: 'Retard',
  EXCUSED: 'Excusé',
};

/** Who is at school today, once a register is called. */
export function RegisterCard({ overview, isNursery }: RegisterCardProps) {
  const { attendanceTaken, todayAttendance, absentStudents } = overview;
  if (!attendanceTaken) {
    return (
      <SectionCard title="Présence du jour">
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>
          L’appel n’est pas encore fait aujourd’hui.
        </Text>
      </SectionCard>
    );
  }

  const missing =
    (todayAttendance.absent ?? 0) + (todayAttendance.late ?? 0) + (todayAttendance.excused ?? 0);
  const others = missing - absentStudents.length;
  return (
    <SectionCard title="Présence du jour">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {REGISTER.map(({ status, label, tint, color }) => (
          <Pill
            key={status}
            label={label}
            value={todayAttendance[status] ?? 0}
            tint={tint}
            color={color}
          />
        ))}
      </View>
      {absentStudents.map((pupil, index) => (
        <MissingPupil key={index} pupil={pupil} isNursery={isNursery} />
      ))}
      {others > 0 ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
          Et{' '}
          {isNursery
            ? countOf(others, 'autre enfant', 'autres enfants')
            : countOf(others, 'autre élève', 'autres élèves')}
          .
        </Text>
      ) : null}
    </SectionCard>
  );
}

interface RegisterCardProps {
  overview: DashboardOverview;
  isNursery: boolean;
}

function MissingPupil({ pupil, isNursery }: { pupil: DashboardAbsentStudent; isNursery: boolean }) {
  return (
    <View
      accessible
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[900] }} numberOfLines={1}>
          {pupil.name}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }} numberOfLines={1}>
          {pupil.className ?? (isNursery ? 'Sans section' : 'Sans classe')}
        </Text>
      </View>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[700] }}>
        {STATUS[pupil.status]}
      </Text>
    </View>
  );
}

function Pill({ label, value, tint, color }: PillProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${label} : ${value}`}
      style={{
        flex: 1,
        backgroundColor: tint,
        borderRadius: 12,
        paddingVertical: 10,
        alignItems: 'center',
      }}
    >
      <Text style={{ fontSize: 18, fontWeight: '800', color }}>{value}</Text>
      <Text style={{ fontSize: 11, color: colors.ink[500], marginTop: 2 }}>{label}</Text>
    </View>
  );
}

interface PillProps {
  label: string;
  value: number;
  tint: string;
  color: string;
}
