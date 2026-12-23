'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { StudentSummary } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface EachStudentAction {
  send: (token: string, studentId: string) => Promise<unknown>;
  /** What to say of the pupils it worked for. */
  done: (students: StudentSummary[]) => string;
}

/**
 * Runs an action on several pupils, one request each. One refusal does not hide the others:
 * the pupils it failed for are named with the reason, and handed to `onFinish`.
 */
export function useForEachStudent({ send, done }: EachStudentAction) {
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
      const succeeded = outcomes.filter(({ answer }) => answer.status === 'fulfilled');
      if (succeeded.length > 0) toast.success(done(succeeded.map(({ student }) => student)));
      const reasons = outcomes.flatMap(({ student, answer }) =>
        answer.status === 'rejected' ? [{ student, reason: errorText(answer.reason) }] : [],
      );
      for (const reason of new Set(reasons.map((refusal) => refusal.reason))) {
        const refused = reasons.filter((refusal) => refusal.reason === reason);
        toast.error(`${namesOf(refused.map(({ student }) => student))} : ${reason}`);
      }
      return queryClient.invalidateQueries({ queryKey: ['students'] });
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
export function namesOf([first, ...others]: StudentSummary[]): string {
  if (!first) return '';
  const name = `${first.firstName} ${first.lastName}`;
  if (others.length === 0) return name;
  return `${name} et ${others.length} autre${others.length > 1 ? 's' : ''}`;
}
