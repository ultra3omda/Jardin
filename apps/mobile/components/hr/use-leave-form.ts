import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import { HR_KEY, requestLeave, type LeaveInput, type LeaveType } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { dayProblem, hasProblem, lastDayProblem } from './form-checks';

interface LeaveTexts {
  /** Whom it is for; empty for oneself. */
  userId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

const EMPTY: LeaveTexts = { userId: '', type: 'PAID', startDate: '', endDate: '', reason: '' };

const problemsOf = ({ startDate, endDate }: LeaveTexts) => ({
  startDate: dayProblem(startDate),
  endDate: lastDayProblem(startDate, endDate),
});

/** What is typed in a request for days off, and what sending it does. */
export function useLeaveForm(onSent: () => void) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(EMPTY);
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  const sending = useMutation({
    mutationFn: (input: LeaveInput) => requestLeave(input),
    onSuccess: () => {
      haptic('success');
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onSent();
    },
  });
  const sendOnce = useSendOnce(sending.mutateAsync);

  return {
    texts,
    problems,
    sending,
    change: (part: Partial<LeaveTexts>) => setTexts((before) => ({ ...before, ...part })),
    send: () => {
      const found = problemsOf(texts);
      setProblems(found);
      if (hasProblem(found)) return;
      const { userId, reason, ...leave } = texts;
      sendOnce({ ...leave, userId: userId || undefined, reason: reason.trim() || undefined });
    },
  };
}
