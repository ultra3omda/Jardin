import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { haptic } from '@klasso/ui-mobile';
import { HR_KEY, requestLeave, type LeaveInput, type LeaveType } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';
import { dayProblem, hasProblem, leaveEndProblem } from './form-checks';

interface LeaveTexts {
  /** Whom it is for; empty until the direction has chosen, and for an employee, who is not asked. */
  userId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

const EMPTY: LeaveTexts = { userId: '', type: 'PAID', startDate: '', endDate: '', reason: '' };

interface LeaveRules {
  /** The direction says whom it is for: left out, the leave would be its own. */
  asksWhom: boolean;
  today: string;
}

const problemsOf = (
  { userId, startDate, endDate }: LeaveTexts,
  { asksWhom, today }: LeaveRules,
) => ({
  userId: asksWhom && !userId ? i18n.t('hr.problems.employee') : undefined,
  startDate: dayProblem(startDate),
  endDate: leaveEndProblem(startDate, endDate, today),
});

/** What is typed in a request for days off, and what sending it does. */
export function useLeaveForm(onSent: () => void, { asksWhom }: Pick<LeaveRules, 'asksWhom'>) {
  const today = isoDateIn(useSchoolTimeZone());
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
      const found = problemsOf(texts, { asksWhom, today });
      setProblems(found);
      if (hasProblem(found)) return;
      const { userId, reason, ...leave } = texts;
      sendOnce({ ...leave, userId: userId || undefined, reason: reason.trim() || undefined });
    },
  };
}
