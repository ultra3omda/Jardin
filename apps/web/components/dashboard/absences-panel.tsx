import { useTranslations } from 'next-intl';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import { StatusChip } from '@/components/ui/status-chip';
import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';

import { AndOthers, NothingYet, Panel } from './panel';

/** Each count of the register, and the status it counts. */
const COLUMNS: { column: keyof DashboardRegister; status: AttendanceStatus }[] = [
  { column: 'present', status: 'PRESENT' },
  { column: 'absent', status: 'ABSENT' },
  { column: 'late', status: 'LATE' },
  { column: 'excused', status: 'EXCUSED' },
];

/** Who is missing or late today, once the register is called. */
export function AbsencesPanel({ overview }: { overview: DashboardOverview }) {
  const t = useTranslations('home.absences');
  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/absences' }}>
      {overview.attendanceTaken ? (
        <Register overview={overview} />
      ) : (
        <NothingYet>{t('notCalled')}</NothingYet>
      )}
    </Panel>
  );
}

function Register({
  overview: { todayAttendance, absentStudents },
}: {
  overview: DashboardOverview;
}) {
  const t = useTranslations('home');
  const tStatus = useTranslations('rollCall.status');
  const { absent, late, excused } = todayAttendance;
  const away = (absent ?? 0) + (late ?? 0) + (excused ?? 0);
  return (
    <>
      <ul className="mb-3 flex flex-wrap gap-2">
        {COLUMNS.map(({ column, status }) => (
          <li key={column}>
            <StatusChip domain="attendance" value={status} size="md">
              {t(`absences.${column}`)}
              <span className="tabular-nums">{todayAttendance[column]}</span>
            </StatusChip>
          </li>
        ))}
      </ul>
      {away === 0 && <NothingYet>{t('absences.nobody')}</NothingYet>}
      <ul className="divide-y divide-hairline">
        {absentStudents.map(({ name, className, status }, index) => (
          <li key={index} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium text-foreground">{name}</p>
              {className && <p className="text-sm text-muted-foreground">{className}</p>}
            </div>
            <StatusChip domain="attendance" value={status}>
              {tStatus(status)}
            </StatusChip>
          </li>
        ))}
      </ul>
      <AndOthers
        shown={absentStudents.length}
        total={away}
        say={(count) => t('andOthers.people', { count })}
      />
    </>
  );
}
