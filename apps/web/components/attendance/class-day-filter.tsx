'use client';

import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { ClassGroup } from '@/lib/api/classroom';

/** While its year is being typed, a date field gives days such as 0202-10-15. */
const COMPLETE_DAY = /^2\d{3}-\d{2}-\d{2}$/;

export interface ClassDay {
  /** Empty for all the classes, where the screen offers it. */
  classId: string;
  date: string;
}

export interface ClassDayFilterProps extends ClassDay {
  groups: ClassGroup[];
  /** Label of the choice that stands for all the classes. */
  noClass?: string;
  disabled?: boolean;
  /** How many changes going elsewhere would lose: when there are some, it asks first. */
  unsavedCount: number;
  /** What it asks then: "Changer sans enregistrer l'appel ?" */
  question: string;
  /** Receives only what changes. */
  onMove: (change: Partial<ClassDay>) => void;
}

export function unsavedText(count: number): string {
  return count > 1
    ? `${count} modifications ne sont pas enregistrées`
    : "1 modification n'est pas enregistrée";
}

/** The class and the day a screen is about. Asks before it takes unsaved input away. */
export function ClassDayFilter({
  classId,
  date,
  groups,
  noClass,
  disabled,
  unsavedCount,
  question,
  onMove,
}: ClassDayFilterProps) {
  const id = useId();
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<Partial<ClassDay> | null>(null);

  function stay() {
    setTypedDate(null);
    setPendingMove(null);
  }

  function move(change: Partial<ClassDay>) {
    stay();
    onMove(change);
  }

  function askToMove(change: Partial<ClassDay>) {
    if (unsavedCount > 0) setPendingMove(change);
    else move(change);
  }

  function typeDate(value: string) {
    setTypedDate(value);
    if (COMPLETE_DAY.test(value) && value !== date) askToMove({ date: value });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <label htmlFor={`${id}-class`} className="sr-only">
        Classe
      </label>
      <ClassSelect
        id={`${id}-class`}
        groups={groups}
        noClass={noClass}
        value={classId}
        disabled={disabled}
        onChange={(next) => askToMove({ classId: next })}
      />
      <label htmlFor={`${id}-date`} className="sr-only">
        Date
      </label>
      <input
        id={`${id}-date`}
        type="date"
        className="h-10 rounded-md border bg-white px-3 text-sm"
        value={typedDate ?? date}
        disabled={disabled}
        onChange={(event) => typeDate(event.target.value)}
        onBlur={() => pendingMove || setTypedDate(null)}
      />
      <ConfirmDialog
        open={pendingMove !== null}
        title={question}
        description={`${unsavedText(unsavedCount)} : elles seront perdues.`}
        confirmLabel="Changer sans enregistrer"
        cancelLabel="Rester"
        destructive
        onConfirm={() => pendingMove && move(pendingMove)}
        onCancel={stay}
      />
    </div>
  );
}
