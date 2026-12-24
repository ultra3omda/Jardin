'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** What the gradebook shows: a write in one of them changes what the others say. */
const GRADEBOOK = ['evaluations', 'grade-periods', 'subjects', 'bulletins'];

/**
 * A write in the gradebook. It is done once the lists on screen are up to date; a refusal
 * often means that they were not, so they are read again then too.
 */
export function useGradebookWrite<Input, Answer>(
  send: (token: string, input: Input) => Promise<Answer>,
) {
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();
  const readAgain = () =>
    Promise.all(GRADEBOOK.map((root) => client.invalidateQueries({ queryKey: [root] })));
  return useMutation({
    mutationFn: (input: Input) => send(requireToken(token), input),
    onSuccess: readAgain,
    onError: () => void readAgain(),
  });
}
