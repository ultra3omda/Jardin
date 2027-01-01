import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import { HR_KEY, createContract, updateContract, type EmploymentContract } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import {
  changesOf,
  inputOf,
  needsOf,
  problemsOf,
  textsOf,
  type ContractTexts,
} from './contract-fields';
import { hasProblem } from './form-checks';

/** What is typed in the form of a contract, and what saving it does. */
export function useContractForm(contract: EmploymentContract | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(() => textsOf(contract));
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  const saving = useMutation({
    mutationFn: (typed: ContractTexts) =>
      contract
        ? updateContract(contract.id, changesOf(contract, typed))
        : createContract(inputOf(typed)),
    onSuccess: () => {
      haptic('success');
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onSaved();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  return {
    texts,
    problems,
    needs: needsOf(texts, contract),
    saving,
    change: (part: Partial<ContractTexts>) => setTexts((before) => ({ ...before, ...part })),
    save: () => {
      const found = problemsOf(texts, contract);
      setProblems(found);
      if (!hasProblem(found)) send(texts);
    },
  };
}

export type ContractForm = ReturnType<typeof useContractForm>;
