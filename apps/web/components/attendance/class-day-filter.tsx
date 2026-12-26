'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import type { ClassGroup } from '@/lib/api/classroom';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** While its year is being typed, a date field gives days such as 0202-10-15. */
const COMPLETE_DAY = /^2\d{3}-\d{2}-\d{2}$/;

export interface ClassDay {
  /** Empty for all the classes, where the screen offers it. */
  classId: string;
  date: string;
}

export interface ClassDayFilterProps extends ClassDay {
  groups: ClassGroup[];
  /** Today at the school: nothing is written before the day itself. */
  latest: string;
  /** Label of the choice that stands for all the classes. */
  noClass?: string;
  disabled?: boolean;
  /** How many changes going elsewhere would lose: when there are some, it asks first. */
  unsavedCount: number;
  /** What it asks then: « Changer sans enregistrer l'appel ? » */
  question: string;
  /** Receives only what changes. */
  onMove: (change: Partial<ClassDay>) => void;
}

/** The class and the day a screen is about. Asks before it takes unsaved input away. */
export function ClassDayFilter({
  classId,
  date,
  groups,
  latest,
  noClass,
  disabled,
  unsavedCount,
  question,
  onMove,
}: ClassDayFilterProps) {
  const t = useTranslations('common');
  const tRefusal = useTranslations('errors.codes');
  const tField = useSchoolTexts('fields');
  const id = useId();
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<Partial<ClassDay> | null>(null);
  const isToCome = typedDate !== null && COMPLETE_DAY.test(typedDate) && typedDate > latest;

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
    if (!COMPLETE_DAY.test(value) || value > latest || value === date) return;
    askToMove({ date: value });
  }

  return (
    <div className="flex flex-wrap gap-3">
      <label htmlFor={`${id}-class`} className="sr-only">
        {tField('class')}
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
        {tField('date')}
      </label>
      <div className="space-y-1">
        <Input
          id={`${id}-date`}
          type="date"
          max={latest}
          className="w-auto"
          value={typedDate ?? date}
          disabled={disabled}
          aria-invalid={isToCome}
          aria-describedby={isToCome ? `${id}-to-come` : undefined}
          onChange={(event) => typeDate(event.target.value)}
          onBlur={() => pendingMove || setTypedDate(null)}
        />
        {isToCome && (
          <p id={`${id}-to-come`} role="alert" className="text-sm text-negative">
            {tRefusal('DAY_TO_COME')}
          </p>
        )}
      </div>
      <ConfirmDialog
        open={pendingMove !== null}
        title={question}
        description={t('unsavedLost', { count: unsavedCount })}
        confirmLabel={t('changeWithoutSaving')}
        cancelLabel={t('stay')}
        destructive
        onConfirm={() => pendingMove && move(pendingMove)}
        onCancel={stay}
      />
    </div>
  );
}
