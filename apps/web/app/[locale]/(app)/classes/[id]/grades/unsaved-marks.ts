'use client';

import { useCallback, useState } from 'react';

import type { SheetPupil } from '@/lib/api/evaluations';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

/** A mark not on record yet: `waiting` to leave or on its way, or stopped by a `problem`. */
export type CellState = 'waiting' | 'problem';

/** The marks of the sheet that are not on record, by cell (`evaluation:pupil`). */
export function useUnsavedMarks() {
  const [cells, setCells] = useState<ReadonlyMap<string, CellState>>(new Map());
  const onState = useCallback((cell: string, state: CellState | null) => {
    setCells((current) => {
      if ((current.get(cell) ?? null) === state) return current;
      const others = [...current].filter(([key]) => key !== cell);
      return new Map(state ? [...others, [cell, state]] : others);
    });
  }, []);
  useUnsavedChanges(cells.size > 0);

  const problems = [...cells].filter(([, state]) => state === 'problem').map(([cell]) => cell);
  return {
    onState,
    hasAny: cells.size > 0,
    problemCount: problems.length,
    problemsIn: (evaluationId: string) =>
      problems.filter((cell) => cell.startsWith(`${evaluationId}:`)).length,
  };
}

export function notSaved(count: number): string {
  return count > 1
    ? `${count} notes ne sont pas enregistrées.`
    : `${count} note n'est pas enregistrée.`;
}

export function pupilName({ firstName, lastName }: SheetPupil): string {
  return `${lastName.toUpperCase()} ${firstName}`;
}
