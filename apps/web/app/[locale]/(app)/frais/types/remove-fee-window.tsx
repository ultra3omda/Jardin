'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ExplainedChoices } from '@/components/crud/explained-choices';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  deleteFeeType,
  refusalDetail,
  updateFeeType,
  useFeeWrite,
  type FeeType,
} from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

/** What becomes of the fee: it goes, with what the pupils owe for it, or is no longer offered. */
type Outcome = 'takeBack' | 'keep';

/**
 * Asks before a fee leaves the catalogue. When pupils have it, the direction chooses what becomes
 * of what they owe; once some of it is invoiced, the fee can only stop being offered.
 */
export function RemoveFeeWindow({ fee, onClose }: { fee: FeeType; onClose: () => void }) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const [chosen, setChosen] = useState<Outcome | ''>('');
  const { mutate, isPending, error } = useOutcome(fee, onClose);
  const { situation, count, isInvoiced, failure } = useSituation(fee, error);
  // One that is no longer offered already has nothing to choose from.
  const isChoice = !isInvoiced && count > 0 && fee.active;
  const isStuck = isInvoiced && !fee.active;
  const outcome = isInvoiced ? 'keep' : isChoice ? chosen : 'takeBack';

  return (
    <Modal
      open
      title={tCommon('deleteNamed', { name: fee.name })}
      onClose={onClose}
      dismissible={!isPending}
    >
      <div className="space-y-4">
        <p className="text-sm">{situation}</p>
        {isChoice && (
          <ExplainedChoices
            question={t('remove.whatToDo')}
            choices={[
              {
                value: 'takeBack',
                label: t('remove.takeBack'),
                explanation: t('remove.takeBackText'),
              },
              { value: 'keep', label: t('remove.keep'), explanation: t('remove.keepText') },
            ]}
            value={chosen}
            onChange={setChosen}
          />
        )}
        <NotSaved what={t('remove.notDone')} error={failure} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            {tCommon(isStuck ? 'close' : 'cancel')}
          </Button>
          {!isStuck && (
            <OutcomeButton
              outcome={outcome}
              isPending={isPending}
              onChosen={(chosenOutcome) =>
                mutate({ outcome: chosenOutcome, isTakenBack: count > 0 })
              }
            />
          )}
        </ModalActions>
      </div>
    </Modal>
  );
}

interface OutcomeButtonProps {
  outcome: Outcome | '';
  isPending: boolean;
  onChosen: (outcome: Outcome) => void;
}

/** Says what it does: deletes the fee, or only stops offering it. */
function OutcomeButton({ outcome, isPending, onChosen }: OutcomeButtonProps) {
  const t = useTranslations('fees');
  const tCommon = useTranslations('common');
  const name = outcome === 'keep' ? t('disable') : tCommon('delete');
  return (
    <Button
      type="button"
      variant={outcome === 'keep' ? 'default' : 'destructive'}
      disabled={isPending || !outcome}
      onClick={() => outcome && onChosen(outcome)}
    >
      {isPending ? tCommon('pleaseWait') : name}
    </Button>
  );
}

/** How many pupils have the fee, by the list or by the refusal of the API, which knows better. */
function useSituation(fee: FeeType, error: Error | null) {
  const t = useSchoolTexts('fees');
  const invoiced = refusalDetail<{ assignedCount: number; invoicedCount: number }>(
    error,
    'FEE_TYPE_INVOICED',
  );
  const justAssigned = refusalDetail<{ assignedCount: number }>(error, 'FEE_TYPE_ASSIGNED');
  const count = (invoiced ?? justAssigned ?? fee).assignedCount;
  const sentences = invoiced
    ? [
        t('remove.invoiced', { count: invoiced.invoicedCount, total: count }),
        fee.active && t('remove.deactivate'),
      ]
    : [
        t(count === 0 ? 'remove.nobody' : 'remove.have', { count }),
        count > 0 && !fee.active && t('remove.takeBackText'),
      ];
  return {
    situation: sentences.filter(Boolean).join(' '),
    count,
    isInvoiced: invoiced !== null,
    failure: invoiced || justAssigned ? null : error,
  };
}

function useOutcome({ id }: FeeType, onDone: () => void) {
  const t = useTranslations('fees');
  const toast = useToast();
  const { mutate, isPending, error } = useFeeWrite(
    async (token, { outcome, isTakenBack }: { outcome: Outcome; isTakenBack: boolean }) => {
      if (outcome === 'keep') await updateFeeType(token, id, { active: false });
      else await deleteFeeType(token, id, { takenBack: isTakenBack });
      return outcome;
    },
  );
  return {
    isPending,
    error,
    mutate: (input: { outcome: Outcome; isTakenBack: boolean }) =>
      mutate(input, {
        onSuccess: (outcome) => {
          toast.success(t(outcome === 'keep' ? 'disabled' : 'remove.done'));
          onDone();
        },
      }),
  };
}
