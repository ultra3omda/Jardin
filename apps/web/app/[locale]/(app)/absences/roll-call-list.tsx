'use client';

import { statusRoleOf } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import type { KeyboardEvent } from 'react';

import {
  AttendanceStatusBadge,
  type AttendanceStatus,
} from '@/components/attendance/attendance-status-badge';
import { StudentAvatar } from '@/components/students/student-avatar';
import { STATUS_SOFT_CLASS } from '@/components/ui/status-chip';
import { StatusIcon } from '@/components/ui/status-icon';
import type { SheetLine } from '@/lib/api/attendance';
import { cn } from '@/lib/utils';

/**
 * The states as the roll call offers them, on the site as in the mobile app: there, late, away,
 * excused (design-system/klasso/pages/appel-presences.md). The figures 1 to 4 follow this order.
 */
export const ROLL_CALL_STATUSES: readonly AttendanceStatus[] = [
  'PRESENT',
  'LATE',
  'ABSENT',
  'EXCUSED',
];

export interface RollCallListProps {
  lines: SheetLine[];
  statusOf: (line: SheetLine) => AttendanceStatus;
  /** Left out for those who may only read the sheet. */
  onMark?: (line: SheetLine, status: AttendanceStatus) => void;
  /** While the roll call is being sent: a mark made now would be wiped by the answer. */
  isSaving?: boolean;
}

/** A shape of 16 pixels needs a thicker line to be told from its neighbours. */
const SHAPE_STROKE = 2.5;

const nameOf = ({ firstName, lastName }: SheetLine) => `${firstName} ${lastName}`;

/**
 * The pupils of a sheet, one line each, on two columns when the screen has the room: who it is,
 * then the four states as segments, each with its shape. The keyboard goes from pupil to pupil
 * with the up and down arrows, and marks with a letter or a figure.
 */
export function RollCallList({ lines, statusOf, onMark, isSaving = false }: RollCallListProps) {
  return (
    // `-mb-px`: the line under the last pupil goes under the edge of the card, which clips it.
    <ul className="-mb-px xl:columns-2 xl:gap-x-0 xl:[column-rule:1px_solid_var(--border-hairline)]">
      {lines.map((line) => (
        <li
          key={line.studentId}
          className="flex min-h-14 break-inside-avoid flex-wrap items-center gap-x-3 gap-y-1 border-b border-hairline px-3 py-1.5 sm:px-4"
        >
          <StudentAvatar student={{ ...line, photoUrl: null }} />
          <div className="min-w-0 flex-1 basis-28">
            <p className="break-words text-sm font-medium text-foreground">{nameOf(line)}</p>
            {line.notes && <p className="text-sm text-muted-foreground">{line.notes}</p>}
          </div>
          {onMark && !line.recordedIn ? (
            <StatusChoice line={line} chosen={statusOf(line)} onMark={onMark} isSaving={isSaving} />
          ) : (
            <StoredStatus line={line} />
          )}
        </li>
      ))}
    </ul>
  );
}

/** The status a key stands for: its place in the line, or the letter of its word. */
function useStatusOfKey(): (key: string) => AttendanceStatus | undefined {
  const t = useTranslations('rollCall.key');
  return (key) =>
    ROLL_CALL_STATUSES.find(
      (status, index) =>
        key === String(index + 1) || key.toLocaleLowerCase() === t(status).toLocaleLowerCase(),
    );
}

/** The choices of the pupil above or under this one. Nothing at either end of the sheet. */
function neighbour(choices: HTMLElement, step: 1 | -1): HTMLElement | undefined {
  const all = Array.from(
    choices.closest('ul')?.querySelectorAll<HTMLElement>('[data-choices]') ?? [],
  );
  return all[all.indexOf(choices) + step];
}

const focusChosen = (choices: HTMLElement | undefined) =>
  choices?.querySelector<HTMLInputElement>('input:checked')?.focus();

interface StatusChoiceProps {
  line: SheetLine;
  chosen: AttendanceStatus;
  onMark: (line: SheetLine, status: AttendanceStatus) => void;
  isSaving: boolean;
}

function StatusChoice({ line, chosen, onMark, isSaving }: StatusChoiceProps) {
  const statusOfKey = useStatusOfKey();

  function keyPressed(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // The sheet is switched off while it is saved, but a browser may still hand a key to the
    // radio that had the focus.
    if (isSaving || (event.target as HTMLInputElement).disabled) return;
    const choices = event.currentTarget;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // The arrows of a group of radios would change the status: here they change the pupil.
      event.preventDefault();
      focusChosen(neighbour(choices, event.key === 'ArrowDown' ? 1 : -1));
      return;
    }
    const status = statusOfKey(event.key);
    if (!status) return;
    event.preventDefault();
    onMark(line, status);
    // The focus follows the mark, so that a screen reader says what was chosen.
    choices.querySelector<HTMLInputElement>(`input[value="${status}"]`)?.focus();
  }

  return (
    <div
      data-choices
      onKeyDown={keyPressed}
      className="ms-auto inline-flex divide-x divide-hairline overflow-hidden rounded-md border border-control bg-card rtl:divide-x-reverse"
    >
      {ROLL_CALL_STATUSES.map((status) => (
        <Segment
          key={status}
          line={line}
          status={status}
          isChosen={chosen === status}
          onChoose={() => onMark(line, status)}
        />
      ))}
    </div>
  );
}

interface SegmentProps {
  line: SheetLine;
  status: AttendanceStatus;
  isChosen: boolean;
  onChoose: () => void;
}

/** One state of a pupil. The chosen one says its word; the others show their shape, 44 pixels wide. */
function Segment({ line, status, isChosen, onChoose }: SegmentProps) {
  const t = useTranslations('rollCall.status');
  const tCommon = useTranslations('common');
  const role = statusRoleOf('attendance', status);
  return (
    // The label is there for the size of the target; the input carries the name.
    <label
      title={t(status)}
      className={cn(
        'relative inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 px-3 text-sm font-semibold duration-press ease-standard has-[:disabled]:cursor-not-allowed has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring motion-safe:transition-colors',
        isChosen
          ? STATUS_SOFT_CLASS[role]
          : 'text-muted-foreground hover:bg-sunken hover:text-foreground',
      )}
    >
      <input
        type="radio"
        name={`status-${line.studentId}`}
        value={status}
        aria-label={tCommon('labelled', { label: nameOf(line), value: t(status) })}
        checked={isChosen}
        onChange={onChoose}
        className="sr-only scroll-mb-28"
      />
      <StatusIcon role={role} className="h-4 w-4 shrink-0" strokeWidth={SHAPE_STROKE} />
      {isChosen && <span aria-hidden="true">{t(status)}</span>}
    </label>
  );
}

function StoredStatus({ line: { status, recordedIn } }: { line: SheetLine }) {
  const t = useTranslations('rollCall');
  return (
    <span className="ms-auto flex flex-wrap items-center justify-end gap-2">
      {recordedIn && (
        <span className="text-sm text-muted-foreground">
          {t('markedIn', { name: recordedIn.name, year: recordedIn.schoolYear })}
        </span>
      )}
      {status ? (
        <AttendanceStatusBadge status={status} />
      ) : (
        <span className="text-sm text-muted-foreground">{t('notMarkedYet')}</span>
      )}
    </span>
  );
}
