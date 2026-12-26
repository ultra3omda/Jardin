'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { wayTo } from '@/components/ui/elsewhere';
import { useRouter } from '@/i18n/routing';
import {
  assignFee,
  useFeeWrite,
  type AssignedFee,
  type FeeAssignmentPreview,
  type FeePupil,
  type FeeToAssign,
  type FeeType,
} from '@/lib/api/fees';
import { mayBeRecorded } from '@/lib/api/money-write';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

import { YearInText } from '../../_components/fee-cells';
import { AssignOutcome } from './assign-outcome';

const ASSIGNED_FEES = '/frais/affectation';

interface Props {
  fee: FeeType;
  /** Sent once confirmed, with the pupils who are kept: what is read here is what is written. */
  asked: FeeToAssign;
  preview: FeeAssignmentPreview;
  /** The pupils the fee is not for, by id, those of the classes looked at before included. */
  leftOut: ReadonlySet<string>;
  onLeaveOut: (pupils: ReadonlySet<string>) => void;
  /** What is being checked again. */
  checking?: FeeToAssign;
  checkError: Error | null;
  onCheckAgain: (asked: FeeToAssign) => void;
  onBack: () => void;
}

/** Who would owe what, before anything is written. */
export function AssignReview(props: Props) {
  const { fee, asked, preview, leftOut, checking, checkError, onCheckAgain, onBack } = props;
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  // Those who are given it again are not named by the next check.
  const [takenBackFrom] = useState(preview.cancelledBefore);
  const { assign, isPending, isSuccess, error } = useAssign();
  // When nobody knows whether it is written, the page itself sends them to look at the list.
  useUnsavedChanges(!isSuccess && !mayBeRecorded(error), isPending);
  const isLeaving = isPending || isSuccess;
  const isBusy = isLeaving || checking !== undefined;
  const everybody = preview.students.map(({ id }) => id);
  const chosen = everybody.filter((id) => !leftOut.has(id));
  return (
    <section
      aria-labelledby="check"
      aria-busy={isBusy}
      className="max-w-2xl space-y-4 rounded-lg border border-hairline bg-card p-4 sm:p-5"
    >
      <Title fee={fee} />
      <AssignOutcome
        preview={preview}
        isForSeveralClasses={asked.level !== undefined}
        chosen={chosen}
        onChoose={(kept) => props.onLeaveOut(leaveOutAllBut(kept, everybody, leftOut))}
        isDisabled={isBusy}
      />
      <TakenBackBefore
        pupils={takenBackFrom}
        isAgain={(checking ?? asked).reassignCancelled === true}
        isDisabled={isBusy}
        onChange={(reassignCancelled) => onCheckAgain({ ...asked, reassignCancelled })}
      />
      <NotSaved what={t('give.notChecked')} error={checkError} />
      <WriteFailed
        what={t('give.notDone')}
        maybe={t.rich('give.maybeDone', { link: wayTo(ASSIGNED_FEES) })}
        error={error}
      />
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="outline" onClick={onBack} disabled={isLeaving}>
          {t('give.change')}
        </Button>
        <Button
          type="button"
          disabled={isBusy || chosen.length === 0}
          onClick={() => assign({ ...asked, studentIds: chosen })}
        >
          {isLeaving ? tCommon('pleaseWait') : t('give.confirm')}
        </Button>
      </div>
    </section>
  );
}

/** Whoever was left out of another class stays so: they are only not shown here. */
function leaveOutAllBut(
  kept: string[],
  shown: string[],
  before: ReadonlySet<string>,
): ReadonlySet<string> {
  const isShown = new Set(shown);
  const isKept = new Set(kept);
  return new Set([
    ...[...before].filter((id) => !isShown.has(id)),
    ...shown.filter((id) => !isKept.has(id)),
  ]);
}

/** The button that led here is gone: the focus goes to the title. */
function Title({ fee }: { fee: FeeType }) {
  const t = useSchoolTexts('fees');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <div>
      <h2 id="check" ref={title} tabIndex={-1} className="text-lg font-semibold outline-none">
        {t('give.check')}
      </h2>
      <p className="text-sm text-muted-foreground">
        {fee.name} <YearInText year={fee.schoolYear} />
      </p>
    </div>
  );
}

interface TakenBackBeforeProps {
  pupils: FeePupil[];
  isAgain: boolean;
  isDisabled: boolean;
  onChange: (isAgain: boolean) => void;
}

/** Somebody decided that these pupils do not owe the fee: it takes a decision to undo that. */
function TakenBackBefore({ pupils, isAgain, isDisabled, onChange }: TakenBackBeforeProps) {
  const t = useSchoolTexts('fees');
  const { list } = useFormats();
  if (pupils.length === 0) return null;
  const count = pupils.length;
  return (
    <div className="space-y-2 text-sm">
      <p>{t('give.before', { count, names: list(pupils.map(({ name }) => name)) })}</p>
      <label className="inline-flex items-center gap-2">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={isAgain}
          disabled={isDisabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        {t('give.again', { count })}
      </label>
    </div>
  );
}

function useAssign() {
  const t = useSchoolTexts('fees');
  const toast = useToast();
  const router = useRouter();
  const { mutate, isPending, isSuccess, error } = useFeeWrite(assignFee);
  /** Nobody received it when they had it already, or when it was taken back from them since. */
  const tell = ({ created, skipped }: AssignedFee) => {
    if (created > 0) toast.success(t('give.done', { count: created }));
    else if (skipped > 0) toast.info(t('give.hadIt', { count: skipped }));
    else toast.error(t('give.notDone'));
  };
  const assign = (asked: FeeToAssign) =>
    mutate(asked, {
      onSuccess: (answer) => {
        tell(answer);
        router.push(ASSIGNED_FEES);
      },
    });
  return { assign, isPending, isSuccess, error };
}
