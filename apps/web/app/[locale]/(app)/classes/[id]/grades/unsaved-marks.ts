'use client';

import { useCallback, useState } from 'react';

import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

/** A mark not on record yet: `typed` only, `sent` to the server, or stopped by a `problem`. */
export type CellState = 'typed' | 'sent' | 'problem';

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
  useUnsavedChanges(
    cells.size > 0,
    [...cells.values()].every((state) => state === 'sent'),
  );

  const problems = [...cells].filter(([, state]) => state === 'problem').map(([cell]) => cell);
  return {
    onState,
    hasAny: cells.size > 0,
    problemCount: problems.length,
    problemsIn: (evaluationId: string) =>
      problems.filter((cell) => cell.startsWith(`${evaluationId}:`)).length,
  };
}
