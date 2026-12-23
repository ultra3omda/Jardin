'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { useSaveMark, type SheetPupil } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { pupilName } from '@/lib/grades/pupil-name';
import { readScore, scoreText, type ScoreProblem } from '@/lib/grades/score-input';

import type { CellState } from './unsaved-marks';

interface ScoreCellProps {
  classId: string;
  evaluationId: string;
  pupil: SheetPupil;
  /** The mark on record, if any. */
  score: number | null;
  maxScore: number;
  /** Told when what is typed is not on record (yet), and when it is again. */
  onState: (cell: string, state: CellState | null) => void;
}

const REASONS: Record<ScoreProblem, (maxScore: number) => string> = {
  'not-a-number': () => 'tapez un nombre, par exemple 12,5.',
  'out-of-scale': (maxScore) => `la note va de 0 à ${scoreText(maxScore)}.`,
  'too-precise': () => 'deux chiffres au plus après la virgule.',
};

/**
 * One mark: saved on leaving the cell, removed (after a confirmation) when it is cleared.
 * What was typed stays in sight, with the reason, until it is on record.
 */
export function ScoreCell(props: ScoreCellProps): JSX.Element {
  const { pupil, score } = props;
  const statusId = useId();
  const cell = useScoreCell(props);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {/* The margin keeps the field in focus above the notice at the bottom of the sheet. */}
      <Input
        inputMode="decimal"
        autoComplete="off"
        className="h-9 w-24 scroll-mb-28 text-end aria-[invalid=true]:border-destructive"
        aria-label={`Note de ${pupil.firstName} ${pupil.lastName.toUpperCase()}`}
        aria-invalid={cell.problem ? true : undefined}
        aria-describedby={statusId}
        value={cell.text}
        onChange={(event) => cell.type(event.target.value)}
        onBlur={cell.commit}
      />
      <span
        id={statusId}
        role="status"
        className={cell.problem ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
      >
        {cell.problem ?? cell.progress}
      </span>
      {cell.hasFailed && (
        <Button type="button" variant="outline" size="sm" onClick={cell.commit}>
          Réessayer
        </Button>
      )}
      <ConfirmDialog
        open={cell.asksRemoval}
        title={`Supprimer la note de ${pupilName(pupil)} ?`}
        description={
          pupil.leftClass
            ? 'Cet élève a quitté la classe : sa note ne pourra plus être ressaisie.'
            : `${score === null ? 'Elle' : `La note ${scoreText(score)}`} ne comptera plus dans la moyenne.`
        }
        confirmLabel="Supprimer la note"
        destructive
        onConfirm={cell.remove}
        onCancel={cell.restore}
      />
    </div>
  );
}

function useScoreCell({ classId, evaluationId, pupil, score, maxScore, onState }: ScoreCellProps) {
  /** What was typed and is not on record; null while the cell shows the mark on record. */
  const [draft, setDraft] = useState<string | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  const [asksRemoval, setAsksRemoval] = useState(false);
  const save = useSaveMark({ classId, evaluationId, studentId: pupil.id });
  const trouble = useProblem(save, isRefused ? draft : null, maxScore);
  const state = trouble.problem ? 'problem' : draft === null ? null : 'waiting';
  useReport(`${evaluationId}:${pupil.id}`, state, onState);

  function type(text: string) {
    setDraft(text);
    setIsRefused(false);
    if (!save.isPending) save.reset();
  }
  function restore() {
    setAsksRemoval(false);
    setDraft(null);
    if (!save.isPending) save.reset();
  }
  function send(next: number | null) {
    setAsksRemoval(false);
    save.mutate(next, {
      // Typed again meanwhile: the new text has its own save to wait for.
      onSuccess: () => setDraft((current) => (current === draft ? null : current)),
    });
  }
  function commit() {
    if (draft === null) return;
    const typed = readScore(draft, maxScore);
    if (typed.kind === 'refused') return setIsRefused(true);
    const next = typed.kind === 'score' ? typed.score : null;
    if (save.isPending && next === save.variables) return;
    if (!save.isPending && next === score) return restore();
    if (next === null) return setAsksRemoval(true);
    send(next);
  }

  return {
    ...trouble,
    text: draft ?? (score === null ? '' : scoreText(score)),
    progress: progressText(save),
    asksRemoval,
    type,
    commit,
    restore,
    remove: () => send(null),
  };
}

type SaveMark = ReturnType<typeof useSaveMark>;

/** Why what is typed is not on record: it is not a mark, or saving it failed. */
function useProblem(save: SaveMark, refusedText: string | null, maxScore: number) {
  const errorMessage = useErrorMessage();
  const read = readScore(refusedText ?? '', maxScore);
  if (read.kind === 'refused') {
    return { problem: `Non enregistrée : ${REASONS[read.problem](maxScore)}`, hasFailed: false };
  }
  if (!save.isError) return { problem: null, hasFailed: false };
  const what = save.variables === null ? 'Non supprimée.' : 'Non enregistrée.';
  return { problem: `${what} ${errorMessage(save.error)}`, hasFailed: true };
}

/** Keeps the sheet informed of a cell, for as long as it is there. */
function useReport(cell: string, state: CellState | null, onState: ScoreCellProps['onState']) {
  useEffect(() => {
    onState(cell, state);
    return () => onState(cell, null);
  }, [cell, state, onState]);
}

function progressText(save: SaveMark): string | null {
  if (save.isPending) {
    // Also paused while it waits for the previous change of the same mark.
    const isOffline = save.isPaused && !onlineManager.isOnline();
    return isOffline ? 'En attente de connexion…' : 'Enregistrement…';
  }
  if (!save.isSuccess) return null;
  return save.data === null ? 'Supprimée' : 'Enregistrée';
}
