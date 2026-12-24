import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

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
import { amountProblem, dayProblem, hasProblem, lastDayProblem } from './form-checks';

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
    baseSalary: contract?.baseSalary ?? '',
    startDate: contract?.startDate.slice(0, 10) ?? '',
    endDate: contract?.endDate?.slice(0, 10) ?? '',
    weeklyHours: contract?.weeklyHours?.toString() ?? '',
    notes: contract?.notes ?? '',
  };
}

function problemsOf({ userId, baseSalary, startDate, endDate, weeklyHours }: ContractTexts) {
  const { min, max } = WEEKLY_HOURS;
  const hours = Number(weeklyHours);
  const isOutOfRange = weeklyHours !== '' && (hours < min || hours > max);
  return {
    userId: userId ? undefined : 'Choisissez un employé.',
    baseSalary: amountProblem(baseSalary, 'Indiquez le salaire de base.'),
    startDate: dayProblem(startDate),
    endDate: endDate ? lastDayProblem(startDate, endDate) : undefined,
    weeklyHours: isOutOfRange ? `Entre ${min} et ${max} heures.` : undefined,
  };
}

function inputOf({ baseSalary, endDate, weeklyHours, notes, ...rest }: ContractTexts) {
  return {
    ...rest,
    baseSalary: Number(baseSalary),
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
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onSaved();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  return {
    texts,
    problems,
    saving,
    change: (part: Partial<ContractTexts>) => setTexts((before) => ({ ...before, ...part })),
    save: () => {
      const found = problemsOf(texts);
      setProblems(found);
      if (!hasProblem(found)) send(inputOf(texts));
    },
  };
}
