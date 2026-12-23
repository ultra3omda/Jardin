import {
  AttendanceStatusBadge,
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
} from '@/components/attendance/attendance-status-badge';
import type { SheetLine } from '@/lib/api/attendance';

export const STATUSES = Object.keys(ATTENDANCE_STATUS_LABELS) as AttendanceStatus[];

export interface RollCallTableProps {
  lines: SheetLine[];
  statusOf: (line: SheetLine) => AttendanceStatus;
  /** Left out for those who may only read the sheet. */
  onMark?: (line: SheetLine, status: AttendanceStatus) => void;
}

export function RollCallTable({ lines, statusOf, onMark }: RollCallTableProps) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-navy-700">
          <th scope="col" className="px-4 py-3">
            Élève
          </th>
          {onMark ? (
            STATUSES.map((status) => (
              <th key={status} scope="col" className="px-2 py-3 text-center">
                {ATTENDANCE_STATUS_LABELS[status]}
              </th>
            ))
          ) : (
            <th scope="col" className="px-4 py-3">
              Statut
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.studentId} className="border-b last:border-0 hover:bg-slate-50">
            <th scope="row" className="px-4 py-3 text-left font-medium">
              {line.lastName} {line.firstName}
              {line.notes && (
                <span className="block text-xs font-normal text-muted-foreground">
                  {line.notes}
                </span>
              )}
            </th>
            {onMark && !line.recordedIn ? (
              STATUSES.map((status) => (
                <td key={status} className="px-2 py-1.5 text-center">
                  <StatusChoice
                    line={line}
                    status={status}
                    isChosen={statusOf(line) === status}
                    onChoose={() => onMark(line, status)}
                  />
                </td>
              ))
            ) : (
              <td colSpan={onMark ? STATUSES.length : 1} className="px-4 py-3">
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
  return (
    // The label is there for the size of the target; the input carries the name.
    <label className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md hover:bg-slate-100">
      <input
        type="radio"
        name={`status-${studentId}`}
        value={status}
        aria-label={`${lastName} ${firstName} : ${ATTENDANCE_STATUS_LABELS[status]}`}
        checked={isChosen}
        onChange={onChoose}
        className="h-4 w-4 scroll-mb-28 accent-ambre-500"
      />
    </label>
  );
}

function StoredStatus({ line: { status, recordedIn } }: { line: SheetLine }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {status ? (
        <AttendanceStatusBadge status={status} />
      ) : (
        <span className="text-muted-foreground">Pas encore pointé</span>
      )}
      {recordedIn && (
        <span className="text-xs text-muted-foreground">
          Pointé en {recordedIn.name} ({recordedIn.schoolYear})
        </span>
      )}
    </span>
  );
}
