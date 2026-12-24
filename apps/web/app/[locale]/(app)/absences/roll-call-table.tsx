import { useTranslations } from 'next-intl';

import {
  ATTENDANCE_STATUSES,
  AttendanceStatusBadge,
  type AttendanceStatus,
} from '@/components/attendance/attendance-status-badge';
import type { SheetLine } from '@/lib/api/attendance';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export interface RollCallTableProps {
  lines: SheetLine[];
  statusOf: (line: SheetLine) => AttendanceStatus;
  /** Left out for those who may only read the sheet. */
  onMark?: (line: SheetLine, status: AttendanceStatus) => void;
}

export function RollCallTable({ lines, statusOf, onMark }: RollCallTableProps) {
  const t = useTranslations('rollCall.status');
  const tField = useSchoolTexts('fields');
  return (
    <table className="w-full text-sm">
      <thead>
        {/* Tight on a phone, so that the four choices fit without scrolling sideways. */}
        <tr className="border-b bg-slate-50 text-start text-[11px] font-semibold uppercase text-navy-700 sm:text-xs sm:tracking-wide">
          <th scope="col" className="px-3 py-3 sm:px-4">
            {tField('student')}
          </th>
          {onMark ? (
            ATTENDANCE_STATUSES.map((status) => (
              <th key={status} scope="col" className="px-1 py-3 text-center sm:px-2">
                {t(status)}
              </th>
            ))
          ) : (
            <th scope="col" className="px-4 py-3">
              {tField('status')}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.studentId} className="border-b last:border-0 hover:bg-slate-50">
            <th scope="row" className="px-3 py-3 text-start font-medium sm:px-4">
              {line.lastName} {line.firstName}
              {line.notes && (
                <span className="block text-xs font-normal text-muted-foreground">
                  {line.notes}
                </span>
              )}
            </th>
            {onMark && !line.recordedIn ? (
              ATTENDANCE_STATUSES.map((status) => (
                <td key={status} className="px-1 py-1.5 text-center sm:px-2">
                  <StatusChoice
                    line={line}
                    status={status}
                    isChosen={statusOf(line) === status}
                    onChoose={() => onMark(line, status)}
                  />
                </td>
              ))
            ) : (
              <td colSpan={onMark ? ATTENDANCE_STATUSES.length : 1} className="px-4 py-3">
                <StoredStatus line={line} />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StatusChoice({
  line: { studentId, lastName, firstName },
  status,
  isChosen,
  onChoose,
}: {
  line: SheetLine;
  status: AttendanceStatus;
  isChosen: boolean;
  onChoose: () => void;
}) {
  const t = useTranslations('rollCall.status');
  const tCommon = useTranslations('common');
  return (
    // The label is there for the size of the target; the input carries the name.
    <label className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md hover:bg-slate-100">
      <input
        type="radio"
        name={`status-${studentId}`}
        value={status}
        aria-label={tCommon('labelled', { label: `${lastName} ${firstName}`, value: t(status) })}
        checked={isChosen}
        onChange={onChoose}
        className="h-4 w-4 scroll-mb-28 accent-ambre-500"
      />
    </label>
  );
}

function StoredStatus({ line: { status, recordedIn } }: { line: SheetLine }) {
  const t = useTranslations('rollCall');
  return (
    <span className="flex flex-wrap items-center gap-2">
      {status ? (
        <AttendanceStatusBadge status={status} />
      ) : (
        <span className="text-muted-foreground">{t('notMarkedYet')}</span>
      )}
      {recordedIn && (
        <span className="text-xs text-muted-foreground">
          {t('markedIn', { name: recordedIn.name, year: recordedIn.schoolYear })}
        </span>
      )}
    </span>
  );
}
