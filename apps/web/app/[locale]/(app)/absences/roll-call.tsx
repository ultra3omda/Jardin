'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  ATTENDANCE_STATUS_TONE,
  ATTENDANCE_STATUSES,
} from '@/components/attendance/attendance-status-badge';
import { ClassDayFilter, type ClassDay } from '@/components/attendance/class-day-filter';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import type { AttendanceSheet, SheetLine } from '@/lib/api/attendance';
import { useClassChoices, useSchoolTimeZone, type ClassChoices } from '@/lib/api/classroom';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { RollCallTable } from './roll-call-table';
import { useRollCall, type RollCallState } from './use-roll-call';

/** Roll call of a class for a day. The API lets the direction and the teachers save it. */
export function RollCall() {
  const t = useSchoolTexts('rollCall');
  const tClasses = useSchoolTexts('classes');
  const role = useAuthStore((s) => s.user?.role);
  const canSave = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const choices = useClassChoices();

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t(canSave ? 'intro' : 'introRead')} />
      {choices.isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : choices.isError ? (
        <ErrorRetry message={tClasses('notLoaded')} onRetry={choices.refetch} />
      ) : choices.defaultClassId ? (
        <ClassRollCall
          groups={choices.groups}
          defaultClassId={choices.defaultClassId}
          canSave={canSave}
        />
      ) : (
        <EmptyState
          icon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
          title={tClasses('none')}
          description={t('noClassHint')}
        />
      )}
    </div>
  );
}

function ClassRollCall({
  groups,
  defaultClassId,
  canSave,
}: Pick<ClassChoices, 'groups'> & { defaultClassId: string; canSave: boolean }) {
  const t = useTranslations('rollCall');
  const timeZone = useSchoolTimeZone();
  // Until a day is chosen it is today, also in a tab left open since yesterday.
  const [chosen, setChosen] = useState<Partial<ClassDay>>({});
  const today = isoDateIn(timeZone);
  const { classId = defaultClassId, date = today } = chosen;
  const rollCall = useRollCall(classId, date);
  const { unsavedCount, isSaving } = rollCall;
  useUnsavedChanges(unsavedCount > 0, isSaving);

  return (
    <>
      <ClassDayFilter
        classId={classId}
        date={date}
        groups={groups}
        latest={today}
        disabled={isSaving}
        unsavedCount={unsavedCount}
        question={t('leaveQuestion')}
        onMove={(change) => setChosen({ ...chosen, ...change })}
      />
      <Sheet rollCall={rollCall} canSave={canSave} />
    </>
  );
}

function Sheet({ rollCall, canSave }: { rollCall: RollCallState; canSave: boolean }) {
  const t = useSchoolTexts('rollCall');
  const tClasses = useSchoolTexts('classes');
  const errorMessage = useErrorMessage();
  const { sheet, isLoading, loadError, reload, statusOf, mark } = rollCall;
  const { unsavedCount, save, isSaving, saveError } = rollCall;
  const stateOf = useStateText();

  if (isLoading) return <TableSkeleton rows={6} cols={5} />;
  if (loadError || !sheet) {
    return (
      <ErrorRetry message={t('notLoaded', { reason: errorMessage(loadError) })} onRetry={reload} />
    );
  }
  if (sheet.lines.length === 0) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
        title={tClasses('noStudent')}
        description={t('noStudentHint')}
      />
    );
  }

  return (
    <>
      <Counts lines={sheet.lines} statusOf={canSave ? statusOf : (line) => line.status} />
      <div className="rounded-xl border bg-white shadow-sm">
        <fieldset disabled={isSaving} className="min-w-0 overflow-x-auto">
          <RollCallTable
            lines={sheet.lines}
            statusOf={statusOf}
            onMark={canSave ? mark : undefined}
          />
        </fieldset>
        <SaveBar
          state={stateOf(sheet, unsavedCount)}
          save={canSave ? save : undefined}
          isSaving={isSaving}
          saveError={saveError}
        />
      </div>
    </>
  );
}

function Counts({
  lines,
  statusOf,
}: {
  lines: SheetLine[];
  statusOf: (line: SheetLine) => SheetLine['status'];
}) {
  const t = useTranslations('rollCall.status');
  const tCommon = useTranslations('common');
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {ATTENDANCE_STATUSES.map((status) => (
        <span
          key={status}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${ATTENDANCE_STATUS_TONE[status]}`}
        >
          {tCommon('labelled', {
            label: t(status),
            value: lines.filter((line) => statusOf(line) === status).length,
          })}
        </span>
      ))}
    </div>
  );
}

/** Says at any moment whether what is on the screen is stored. */
function useStateText(): (sheet: AttendanceSheet, unsavedCount: number) => string {
  const t = useSchoolTexts('rollCall');
  const tCommon = useTranslations('common');
  const { moment } = useFormats();

  return ({ lines, lastSaved }, unsavedCount) => {
    const missing = lines.filter((line) => line.status === null).length;
    if (missing === lines.length) return t('neverSaved');

    const sentences = missing > 0 ? [t('notMarked', { number: missing })] : [];
    if (unsavedCount > 0) sentences.push(tCommon('unsaved', { count: unsavedCount }));
    else if (lastSaved) {
      sentences.push(t('lastSaved', { at: moment(lastSaved.at), by: lastSaved.by }));
    }
    return sentences.join(' ');
  };
}

function SaveBar({
  state,
  save,
  isSaving,
  saveError,
}: Pick<RollCallState, 'isSaving' | 'saveError'> & {
  state: string;
  /** Left out for those who may only read the sheet. */
  save?: () => void;
}) {
  const t = useTranslations('rollCall');
  const tCommon = useTranslations('common');
  return (
    <div className="sticky bottom-0 space-y-3 rounded-b-xl border-t bg-white px-4 py-3">
      <NotSaved what={t('notSaved')} error={saveError} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {state}
        </p>
        {save && (
          <Button type="button" variant="accent" onClick={save} disabled={isSaving}>
            {isSaving ? tCommon('saving') : t('save')}
          </Button>
        )}
      </div>
    </div>
  );
}
