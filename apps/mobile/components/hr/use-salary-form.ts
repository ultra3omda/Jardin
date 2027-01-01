import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import { HR_KEY, changeSalary, removeSalaryChange, type EmploymentContract } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { readAmount } from '@/lib/billing/millimes';
import { missingPay } from './contract-fields';
import { amountProblem, hasProblem, salaryDayProblem } from './form-checks';

const EMPTY = { baseSalary: '', effectiveOn: '' };

const problemsOf = ({ baseSalary, effectiveOn }: typeof EMPTY, contract: EmploymentContract) => ({
  baseSalary: amountProblem(baseSalary, missingPay(contract)),
  effectiveOn: salaryDayProblem(effectiveOn, contract),
});

/** The new salary that is typed, and the changes the contract has already. */
export function useSalaryForm(contract: EmploymentContract, onSaved: () => void) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(EMPTY);
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  // The sheet was opened with the contract of that moment: what is removed since leaves this list.
  const [steps, setSteps] = useState(contract.salarySteps);
  const recorded = () => {
    haptic('success');
    void queryClient.invalidateQueries({ queryKey: HR_KEY });
  };
  const saving = useMutation({
    mutationFn: (change: { baseSalary: number; effectiveOn: string }) =>
      changeSalary(contract.id, change),
    onSuccess: () => {
      recorded();
      onSaved();
    },
  });
  const removing = useMutation({
    mutationFn: (stepId: string) => removeSalaryChange(contract.id, stepId),
    onSuccess: (_answer, stepId) => {
      setSteps((before) => before.filter(({ id }) => id !== stepId));
      recorded();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  return {
    texts,
    problems,
    steps,
    saving,
    removing,
    remove: useSendOnce(removing.mutateAsync),
    change: (part: Partial<typeof EMPTY>) => setTexts((before) => ({ ...before, ...part })),
    save: () => {
      const found = problemsOf(texts, contract);
      const baseSalary = readAmount(texts.baseSalary);
      setProblems(found);
      if (baseSalary === null || hasProblem(found)) return;
      send({ baseSalary, effectiveOn: texts.effectiveOn });
    },
  };
}
