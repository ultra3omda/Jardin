'use client';

import { whose } from '@ecole-saas/shared';
import { onlineManager } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { useSaveMark, type SheetPupil } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { pupilName } from '@/lib/grades/pupil-name';
import { readScore, type ScoreProblem } from '@/lib/grades/score-input';
import { useFormats } from '@/lib/i18n/use-formats';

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

const REASONS = {
  'not-a-number': 'notNumber',
  'out-of-scale': 'tooHigh',
  'too-precise': 'tooFine',
} as const satisfies Record<ScoreProblem, string>;

/** A mark with a decimal, to show how one is written. */
const EXAMPLE = 12.5;

/**
 * One mark: saved on leaving the cell, removed (after a confirmation) when it is cleared.
 * What was typed stays in sight, with the reason, until it is on record.
 */
export function ScoreCell(props: ScoreCellProps): JSX.Element {
  const t = useTranslations('marks');
  const tCommon = useTranslations('common');
  const { mark } = useFormats();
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
        aria-label={t('ofPupil', whose(`${pupil.firstName} ${pupil.lastName.toUpperCase()}`))}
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
          {tCommon('retry')}
        </Button>
      )}
      <ConfirmDialog
        open={cell.asksRemoval}
        title={t('removeQuestion', whose(pupilName(pupil)))}
        description={
          pupil.leftClass
            ? t('removeLeaverText')
            : score === null
              ? t('removeSentText')
              : t('removeText', { mark: mark(score) })
        }
        confirmLabel={t('remove')}
        destructive
        onConfirm={cell.remove}
        onCancel={cell.restore}
      />
    </div>
  );
}

function useScoreCell({ classId, evaluationId, pupil, score, maxScore, onState }: ScoreCellProps) {
  const { mark } = useFormats();
  /** What was typed and is not on record; null while the cell shows the mark on record. */
  const [draft, setDraft] = useState<string | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  const [asksRemoval, setAsksRemoval] = useState(false);
  const save = useSaveMark({ classId, evaluationId, studentId: pupil.id });
  const trouble = useProblem(save, isRefused ? draft : null, maxScore);
  const isSent = save.isPending && !isWaitingForNetwork(save) && valueOf(draft) === save.variables;
  const unsaved = isSent ? 'sent' : 'typed';
  const state = trouble.problem ? 'problem' : draft === null ? null : unsaved;
  useReport(`${evaluationId}:${pupil.id}`, state, onState);

  function valueOf(text: string | null) {
    const typed = readScore(text ?? '', maxScore);
    return typed.kind === 'score' ? typed.score : null;
  }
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
    if (readScore(draft, maxScore).kind === 'refused') return setIsRefused(true);
    const next = valueOf(draft);
    if (save.isPending && next === save.variables) return;
    if (!save.isPending && next === score) return restore();
    if (next === null) return setAsksRemoval(true);
    send(next);
  }

  return {
    ...trouble,
    text: draft ?? (score === null ? '' : mark(score)),
    progress: useProgress(save),
    asksRemoval,
    type,
    commit,
    restore,
    remove: () => send(null),
  };
}

type SaveMark = ReturnType<typeof useSaveMark>;

/** It is also paused while it waits for the previous change of the same mark. */
const isWaitingForNetwork = (save: SaveMark) => save.isPaused && !onlineManager.isOnline();

/** Why what is typed is not on record: it is not a mark, or saving it failed. */
function useProblem(save: SaveMark, refusedText: string | null, maxScore: number) {
  const t = useTranslations('marks.problem');
  const { mark } = useFormats();
  const errorMessage = useErrorMessage();
  const read = readScore(refusedText ?? '', maxScore);
  if (read.kind === 'refused') {
    const values = { example: mark(EXAMPLE), max: mark(maxScore) };
    return { problem: t(REASONS[read.problem], values), hasFailed: false };
  }
  if (!save.isError) return { problem: null, hasFailed: false };
  const what = save.variables === null ? 'notRemoved' : 'refused';
  return { problem: t(what, { reason: errorMessage(save.error) }), hasFailed: true };
}

/** Keeps the sheet informed of a cell, for as long as it is there. */
function useReport(cell: string, state: CellState | null, onState: ScoreCellProps['onState']) {
  useEffect(() => {
    onState(cell, state);
    return () => onState(cell, null);
  }, [cell, state, onState]);
}

function useProgress(save: SaveMark): string | null {
  const t = useTranslations('marks');
  const tCommon = useTranslations('common');
  if (save.isPending) return isWaitingForNetwork(save) ? t('offline') : tCommon('saving');
  if (!save.isSuccess) return null;
  return t(save.data === null ? 'removed' : 'saved');
}
