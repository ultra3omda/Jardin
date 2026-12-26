'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ATTENDANCE_STATUSES } from '@/components/attendance/attendance-status-badge';
import { ClassDayFilter, type ClassDay } from '@/components/attendance/class-day-filter';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import { StatusIcon } from '@/components/ui/status-icon';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import type { AttendanceSheet, SheetLine } from '@/lib/api/attendance';
import { useClassChoices, useSchoolTimeZone, type ClassChoices } from '@/lib/api/classroom';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { RollCallList } from './roll-call-list';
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
  const { sheet, isLoading, loadError, reload } = rollCall;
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

  return <FilledSheet rollCall={rollCall} sheet={sheet} canSave={canSave} />;
}

interface FilledSheetProps {
  rollCall: RollCallState;
  sheet: AttendanceSheet;
  canSave: boolean;
}

/** A sheet with pupils: the count, the list, and the bar that saves it. */
function FilledSheet({ rollCall, sheet, canSave }: FilledSheetProps) {
  const t = useSchoolTexts('rollCall');
  const { statusOf, mark, unsavedCount, save, isSaving, saveError } = rollCall;
  const state = useStateText()(sheet, unsavedCount);

  return (
    <>
      <div className="space-y-2">
        <Counts lines={sheet.lines} statusOf={canSave ? statusOf : (line) => line.status} />
        <LastSaved sheet={sheet} />
        {/* Read by whoever has a keyboard: a phone has none. */}
        {canSave && (
          <p className="hidden text-sm text-muted-foreground lg:block">{t('keysHint')}</p>
        )}
      </div>
      {/* No `overflow-hidden` on the card: its bar would no longer stick to the screen. */}
      <div className="rounded-lg border border-hairline bg-card">
        <fieldset disabled={isSaving} className="min-w-0 overflow-hidden rounded-[inherit]">
          <RollCallList
            lines={sheet.lines}
            statusOf={statusOf}
            onMark={canSave ? mark : undefined}
          />
        </fieldset>
        {(canSave || state) && (
          <SaveBar
            state={state}
            save={canSave ? save : undefined}
            saveLabel={t(sheet.lastSaved ? 'update' : 'save')}
            isSaving={isSaving}
            saveError={saveError}
          />
        )}
      </div>
    </>
  );
}

/** How many pupils are in each state. It also tells which shape of the list means what. */
function Counts({
  lines,
  statusOf,
}: {
  lines: SheetLine[];
  statusOf: (line: SheetLine) => SheetLine['status'];
}) {
  const t = useTranslations('rollCall');
  const tCommon = useTranslations('common');
  return (
    <ul aria-label={t('counts')} className="flex flex-wrap gap-2">
      {ATTENDANCE_STATUSES.map((status) => (
        <li key={status} className="flex">
          <StatusChip domain="attendance" value={status} size="md" className="tabular-nums">
            {tCommon('labelled', {
              label: t(`status.${status}`),
              value: lines.filter((line) => statusOf(line) === status).length,
            })}
          </StatusChip>
        </li>
      ))}
    </ul>
  );
}

/** Above the list: who saved this roll call, and when. Nothing for one nobody has saved. */
function LastSaved({ sheet: { lastSaved } }: { sheet: AttendanceSheet }) {
  const t = useTranslations('rollCall');
  const { moment } = useFormats();
  if (!lastSaved) return null;
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <StatusIcon role="positive" className="h-4 w-4 shrink-0 text-positive" />
      {t('lastSaved', { at: moment(lastSaved.at), by: lastSaved.by })}
    </p>
  );
}

/** Says at any moment what is on the screen and not stored yet. */
function useStateText(): (sheet: AttendanceSheet, unsavedCount: number) => string {
  const t = useSchoolTexts('rollCall');
  const tCommon = useTranslations('common');

  return ({ lines }, unsavedCount) => {
    const missing = lines.filter((line) => line.status === null).length;
    if (missing === lines.length) return t('neverSaved');

    const sentences = missing > 0 ? [t('notMarked', { number: missing })] : [];
    if (unsavedCount > 0) sentences.push(tCommon('unsaved', { count: unsavedCount }));
    return sentences.join(' ');
  };
}

function SaveBar({
  state,
  save,
  saveLabel,
  isSaving,
  saveError,
}: Pick<RollCallState, 'isSaving' | 'saveError'> & {
  state: string;
  /** Left out for those who may only read the sheet. */
  save?: () => void;
  saveLabel: string;
}) {
  const t = useTranslations('rollCall');
  return (
    <div className="sticky bottom-0 space-y-3 rounded-b-lg border-t border-hairline bg-card px-4 py-3 shadow-raised">
      <NotSaved what={t('notSaved')} error={saveError} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-muted-foreground">
          {state}
        </p>
        {save && (
          <Button type="button" onClick={save} loading={isSaving} className="w-full sm:w-auto">
            {saveLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
