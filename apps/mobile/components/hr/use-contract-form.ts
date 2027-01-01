import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import {
  HR_KEY,
  createContract,
  updateContract,
  type ContractChanges,
  type ContractInput,
  type ContractType,
  type EmploymentContract,
} from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { readAmount } from '@/lib/billing/millimes';
import i18n from '@/lib/i18n';
import { typedAmount } from '@/lib/school/money';
import { amountProblem, dayProblem, endProblem, hasProblem } from './form-checks';

const WEEKLY_HOURS = { min: 1, max: 80 };

/** What is typed, before it is read as days and numbers. */
interface ContractTexts {
  userId: string;
  type: ContractType;
  baseSalary: string;
  startDate: string;
  endDate: string;
  weeklyHours: string;
  notes: string;
}

function textsOf(contract: EmploymentContract | null): ContractTexts {
  return {
    userId: contract?.userId ?? '',
    type: contract?.type ?? 'CDI',
    baseSalary: contract ? typedAmount(Number(contract.baseSalary)) : '',
    startDate: contract?.startDate.slice(0, 10) ?? '',
    endDate: contract?.endDate?.slice(0, 10) ?? '',
    weeklyHours: contract?.weeklyHours?.toString() ?? '',
    notes: contract?.notes ?? '',
  };
}

/**
 * A contract for a fixed term says when it ends. One that was written without it, before this was
 * asked, can still have the rest of its terms corrected.
 */
function needsItsEnd(type: ContractType, before: EmploymentContract | null): boolean {
  const neverHadIt = before?.type === 'CDD' && before.endDate === null;
  return type === 'CDD' && !neverHadIt;
}

function problemsOf(
  { userId, baseSalary, startDate, endDate, weeklyHours }: ContractTexts,
  { isEndNeeded }: { isEndNeeded: boolean },
) {
  const hours = Number(weeklyHours);
  const isOutOfRange = weeklyHours !== '' && (hours < WEEKLY_HOURS.min || hours > WEEKLY_HOURS.max);
  return {
    userId: userId ? undefined : i18n.t('hr.problems.employee'),
    baseSalary: amountProblem(baseSalary, i18n.t('hr.problems.baseSalary')),
    startDate: dayProblem(startDate),
    endDate: endProblem(startDate, endDate, { isNeeded: isEndNeeded }),
    weeklyHours: isOutOfRange ? i18n.t('hr.problems.hours', WEEKLY_HOURS) : undefined,
  };
}

function inputOf({ baseSalary, endDate, weeklyHours, notes, ...rest }: ContractTexts) {
  return {
    ...rest,
    // Nothing is sent while the salary does not read as an amount.
    baseSalary: readAmount(baseSalary) ?? 0,
    endDate: endDate || null,
    weeklyHours: weeklyHours ? Number(weeklyHours) : null,
    notes: notes.trim() || null,
  } satisfies ContractInput;
}

/** Only what was corrected: the rest may have been changed by somebody else meanwhile. */
function changesOf(contract: EmploymentContract, input: ContractInput): ContractChanges {
  const before: ContractInput = inputOf(textsOf(contract));
  const fields = Object.keys(input) as (keyof ContractInput)[];
  return Object.fromEntries(
    fields.filter((field) => input[field] !== before[field]).map((field) => [field, input[field]]),
  );
}

/** What is typed in the form of a contract, and what saving it does. */
export function useContractForm(contract: EmploymentContract | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(() => textsOf(contract));
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  const saving = useMutation({
    mutationFn: (input: ContractInput) =>
      contract ? updateContract(contract.id, changesOf(contract, input)) : createContract(input),
    onSuccess: () => {
      haptic('success');
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onSaved();
    },
  });
  const send = useSendOnce(saving.mutateAsync);
  const isEndNeeded = needsItsEnd(texts.type, contract);

  return {
    texts,
    problems,
    isEndNeeded,
    saving,
    change: (part: Partial<ContractTexts>) => setTexts((before) => ({ ...before, ...part })),
    save: () => {
      const found = problemsOf(texts, { isEndNeeded });
      setProblems(found);
      if (!hasProblem(found)) send(inputOf(texts));
    },
  };
}
