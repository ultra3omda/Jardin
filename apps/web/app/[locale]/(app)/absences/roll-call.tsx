'use client';

import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';

import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_TONE,
} from '@/components/attendance/attendance-status-badge';
import { ClassSelect } from '@/components/attendance/class-select';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import type { AttendanceSheet, SheetLine } from '@/lib/api/attendance';
import { useClassChoices, useSchoolTimeZone, type ClassChoices } from '@/lib/api/classroom';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { RollCallTable, STATUSES } from './roll-call-table';
import { useRollCall, type RollCallState } from './use-roll-call';

/** While its year is being typed, a date field gives days such as 0202-10-15. */
const COMPLETE_DAY = /^2\d{3}-\d{2}-\d{2}$/;

/** Where the person wants to go: another class or another day. */
type Move = { classId: string } | { date: string };

/** Roll call of a class for a day. The API lets the direction and the teachers save it. */
export function RollCall() {
  const role = useAuthStore((s) => s.user?.role);
  const canSave = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const choices = useClassChoices();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Absences & présences"
        description={
          canSave
            ? 'Marquez les absents et les retards, puis enregistrez : les autres élèves sont présents.'
            : "Consultez l'appel de chaque classe."
        }
      />
      {choices.isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : choices.isError ? (
        <ErrorRetry message="Impossible de charger les classes." onRetry={choices.refetch} />
      ) : choices.defaultClassId ? (
        <ClassRollCall
          groups={choices.groups}
          defaultClassId={choices.defaultClassId}
          canSave={canSave}
        />
      ) : (
        <EmptyState
          icon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
          title="Aucune classe"
          description="L'appel se fait par classe : la direction doit d'abord créer les classes."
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
  const timeZone = useSchoolTimeZone();
  const [chosen, setChosen] = useState<{ classId?: string; date?: string }>({});
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<Move | null>(null);

  const classId = chosen.classId ?? defaultClassId;
  const date = chosen.date ?? isoDateIn(timeZone);
  const rollCall = useRollCall(classId, date);
  const { unsavedCount, isSaving } = rollCall;
  useUnsavedChanges(unsavedCount > 0);

  function moveTo(move: Move) {
    setChosen({ ...chosen, ...move });
    setTypedDate(null);
    setPendingMove(null);
  }

  function askToMove(move: Move) {
    if (unsavedCount > 0) setPendingMove(move);
    else moveTo(move);
  }

  function typeDate(value: string) {
    setTypedDate(value);
    if (COMPLETE_DAY.test(value) && value !== date) askToMove({ date: value });
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <label htmlFor="attendance-class" className="sr-only">
          Classe
        </label>
        <ClassSelect
          id="attendance-class"
          groups={groups}
          value={classId}
          disabled={isSaving}
          onChange={(next) => askToMove({ classId: next })}
        />
        <label htmlFor="attendance-date" className="sr-only">
          Date
        </label>
        <input
          id="attendance-date"
          type="date"
          className="h-10 rounded-md border bg-white px-3 text-sm"
          value={typedDate ?? date}
          disabled={isSaving}
          onChange={(event) => typeDate(event.target.value)}
          onBlur={() => pendingMove || setTypedDate(null)}
        />
      </div>

      <Sheet rollCall={rollCall} canSave={canSave} timeZone={timeZone} />

      <ConfirmDialog
        open={pendingMove !== null}
        title="Changer sans enregistrer l'appel ?"
        description={`${countOf(unsavedCount)} : elles seront perdues.`}
        confirmLabel="Changer sans enregistrer"
        cancelLabel="Rester"
        destructive
        onConfirm={() => pendingMove && moveTo(pendingMove)}
        onCancel={() => {
          setPendingMove(null);
          setTypedDate(null);
        }}
      />
    </>
  );
}

function countOf(unsaved: number): string {
  return unsaved > 1
    ? `${unsaved} modifications ne sont pas enregistrées`
    : "1 modification n'est pas enregistrée";
}

function Sheet({
  rollCall,
  canSave,
  timeZone,
}: {
  rollCall: RollCallState;
  canSave: boolean;
  timeZone: string;
}) {
  const errorMessage = useErrorMessage();
  const { sheet, isLoading, loadError, reload, statusOf, mark } = rollCall;
  const { unsavedCount, save, isSaving, saveError } = rollCall;

  if (isLoading) return <TableSkeleton rows={6} cols={5} />;
  if (loadError || !sheet) {
    return (
      <ErrorRetry
        message={`L'appel de cette classe n'a pas pu être chargé. ${errorMessage(loadError)}`}
        onRetry={reload}
      />
    );
  }
  if (sheet.lines.length === 0) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
        title="Aucun élève dans cette classe"
        description="Choisissez une autre classe, ou rattachez des élèves à celle-ci depuis leur fiche."
      />
    );
  }

  return (
    <>
      <Counts lines={sheet.lines} statusOf={canSave ? statusOf : (line) => line.status} />
      <div className="rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <RollCallTable
            lines={sheet.lines}
            statusOf={statusOf}
            onMark={canSave ? mark : undefined}
          />
        </div>
        <SaveBar
          state={stateOf(sheet, unsavedCount, timeZone)}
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
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {STATUSES.map((status) => (
        <span
          key={status}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${ATTENDANCE_STATUS_TONE[status]}`}
        >
          {ATTENDANCE_STATUS_LABELS[status]} :{' '}
          {lines.filter((line) => statusOf(line) === status).length}
        </span>
      ))}
    </div>
  );
}

/** Says at any moment whether what is on the screen is stored. */
function stateOf(sheet: AttendanceSheet, unsavedCount: number, timeZone: string): string {
  const missing = sheet.lines.filter((line) => line.status === null).length;
  if (missing === sheet.lines.length) return "L'appel n'a pas encore été enregistré.";

  const sentences = missing > 0 ? [`Élèves pas encore pointés : ${missing}.`] : [];
  if (unsavedCount > 0) sentences.push(`${countOf(unsavedCount)}.`);
  else if (sheet.lastSaved) {
    const at = formatDateTimeIn(timeZone, new Date(sheet.lastSaved.at), 'fr');
    sentences.push(`Dernier enregistrement : ${at}, par ${sheet.lastSaved.by}.`);
  }
  return sentences.join(' ');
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
  const errorMessage = useErrorMessage();
  return (
    <div className="sticky bottom-0 space-y-3 rounded-b-xl border-t bg-white px-4 py-3">
      {saveError && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <strong className="font-semibold">L&apos;appel n&apos;est pas enregistré.</strong>{' '}
          {errorMessage(saveError)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {state}
        </p>
        {save && (
          <Button type="button" variant="accent" onClick={save} disabled={isSaving}>
            {isSaving ? 'Enregistrement…' : "Enregistrer l'appel"}
          </Button>
        )}
      </div>
    </div>
  );
}
