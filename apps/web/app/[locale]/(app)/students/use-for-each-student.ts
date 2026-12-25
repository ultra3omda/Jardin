'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import type { StudentSummary } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface EachStudentAction<Answer> {
  send: (token: string, studentId: string) => Promise<Answer>;
  /** What to say of the pupils it worked for. */
  done: (names: string, answers: Answer[]) => string;
}

/**
 * Runs an action on several pupils, one request each. One refusal does not hide the others:
 * the pupils it failed for are named with the reason, and handed to `onFinish`.
 */
export function useForEachStudent<Answer>({ send, done }: EachStudentAction<Answer>) {
  const tCommon = useTranslations('common');
  const namesOf = useNamesOf();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorText = useErrorMessage();

  const mutation = useMutation({
    mutationFn: async (students: StudentSummary[]) => {
      const token = requireToken(accessToken);
      const answers = await Promise.allSettled(students.map(({ id }) => send(token, id)));
      return students.map((student, i) => ({ student, answer: answers[i]! }));
    },
    onSuccess: (outcomes) => {
      const answers = outcomes.flatMap(({ student, answer }) =>
        answer.status === 'fulfilled' ? [{ student, value: answer.value }] : [],
      );
      const succeeded = answers.map(({ student }) => student);
      if (succeeded.length > 0) {
        toast.success(
          done(
            namesOf(succeeded),
            answers.map(({ value }) => value),
          ),
        );
      }
      const refusals = outcomes.flatMap(({ student, answer }) =>
        answer.status === 'rejected' ? [{ student, reason: errorText(answer.reason) }] : [],
      );
      for (const reason of new Set(refusals.map((refusal) => refusal.reason))) {
        const refused = refusals.filter((refusal) => refusal.reason === reason);
        const names = namesOf(refused.map(({ student }) => student));
        toast.error(tCommon('labelled', { label: names, value: reason }));
      }
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['students'] }),
        ...succeeded.map(({ id }) => queryClient.invalidateQueries({ queryKey: ['student', id] })),
      ]);
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return {
    isPending: mutation.isPending,
    run: (students: StudentSummary[], onFinish: (failedIds: string[]) => void) =>
      mutation.mutate(students, {
        onSuccess: (outcomes) =>
          onFinish(
            outcomes
              .filter(({ answer }) => answer.status === 'rejected')
              .map(({ student }) => student.id),
          ),
      }),
  };
}

/** `Lina Ben Ali`, or `Lina Ben Ali et 4 autres`: a toast has no room for a whole class. */
function useNamesOf(): (students: StudentSummary[]) => string {
  const t = useTranslations('students');
  return ([first, ...others]) => {
    if (!first) return '';
    const name = `${first.firstName} ${first.lastName}`;
    return others.length === 0 ? name : t('andOthers', { name, count: others.length });
  };
}
