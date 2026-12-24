import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, readable, tintOf } from '@klasso/ui-mobile';
import type { DashboardAbsentStudent, DashboardOverview } from '@/lib/api/dashboard';
import { SectionCard } from './section-card';

const REGISTER = [
  { status: 'present', color: colors.success },
  { status: 'absent', color: colors.danger },
  { status: 'late', color: colors.warning },
  { status: 'excused', color: colors.ink[500] },
] as const;

/** Who is at school today, once a register is called. */
export function RegisterCard({ overview, isNursery }: RegisterCardProps) {
  const { t } = useTranslation();
  const { attendanceTaken, todayAttendance, absentStudents } = overview;
  if (!attendanceTaken) {
    return (
      <SectionCard title={t('home.register.title')}>
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('home.register.notCalled')}</Text>
      </SectionCard>
    );
  }

  const missing =
    (todayAttendance.absent ?? 0) + (todayAttendance.late ?? 0) + (todayAttendance.excused ?? 0);
  const others = missing - absentStudents.length;
  return (
    <SectionCard title={t('home.register.title')}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {REGISTER.map(({ status, color }) => (
          <Pill
            key={status}
            label={t(`home.register.${status}`)}
            value={todayAttendance[status] ?? 0}
            color={color}
          />
        ))}
      </View>
      {absentStudents.map((pupil, index) => (
        <MissingPupil key={index} pupil={pupil} isNursery={isNursery} />
      ))}
      {others > 0 ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
          {t(isNursery ? 'home.register.otherChildren' : 'home.register.otherPupils', {
            count: others,
          })}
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
  const { t } = useTranslation();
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
          {pupil.className ?? t(isNursery ? 'home.register.withoutGroup' : 'children.noClass')}
        </Text>
      </View>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[700] }}>
        {t(`rollCall.status.${pupil.status}`)}
      </Text>
    </View>
  );
}

function Pill({ label, value, color }: PillProps) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('common.labelled', { label, value })}
      style={{
        flex: 1,
        backgroundColor: tintOf(color),
        borderRadius: 12,
        paddingVertical: 10,
        alignItems: 'center',
      }}
    >
      <Text style={{ fontSize: 18, fontWeight: '800', color: readable(color) }}>{value}</Text>
      <Text style={{ fontSize: 11, color: colors.ink[500], marginTop: 2 }}>{label}</Text>
    </View>
  );
}

interface PillProps {
  label: string;
  value: number;
  color: string;
}
