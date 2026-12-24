import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import type { DashboardOverview } from '@/lib/api/dashboard';

import { AndOthers, NothingYet, Panel } from './panel';

const COLUMNS = [
  { column: 'present', label: 'Présents', tone: 'bg-green-50 text-green-800' },
  { column: 'absent', label: 'Absents', tone: 'bg-red-50 text-red-800' },
  { column: 'late', label: 'Retards', tone: 'bg-yellow-50 text-yellow-800' },
  { column: 'excused', label: 'Excusés', tone: 'bg-slate-50 text-slate-700' },
] as const;

/** Who is missing or late today, once the register is called. */
export function AbsencesPanel({ overview }: { overview: DashboardOverview }) {
  return (
    <Panel title="Absences du jour" link={{ label: 'Voir tout', href: '/absences' }}>
      {overview.attendanceTaken ? (
        <Register overview={overview} />
      ) : (
        <NothingYet>L’appel n’est pas encore fait aujourd’hui.</NothingYet>
      )}
    </Panel>
  );
}

function Register({
  overview: { todayAttendance, absentStudents },
}: {
  overview: DashboardOverview;
}) {
  const { absent, late, excused } = todayAttendance;
  const away = (absent ?? 0) + (late ?? 0) + (excused ?? 0);
  return (
    <>
      <dl className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {COLUMNS.map(({ column, label, tone }) => (
          <div key={column} className={`flex flex-col-reverse rounded-xl p-3 ${tone}`}>
            <dt className="text-xs">{label}</dt>
            <dd className="text-lg font-bold">{todayAttendance[column]}</dd>
          </div>
        ))}
      </dl>
      {away === 0 && <NothingYet>Personne ne manque.</NothingYet>}
      <ul className="space-y-2">
        {absentStudents.map(({ name, className, status }, index) => (
          <li
            key={index}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">{name}</p>
              {className && <p className="text-xs text-ink-500">{className}</p>}
            </div>
            <AttendanceStatusBadge status={status} />
          </li>
        ))}
      </ul>
      <AndOthers shown={absentStudents.length} total={away} />
    </>
  );
}
