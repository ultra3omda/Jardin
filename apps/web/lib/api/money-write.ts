'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { ApiError, INVALID_ANSWER, NO_ANSWER_STATUS } from './api-error';

/**
 * What shows money. A write in one of them changes what the others say: a payment in cash
 * enters the till, settles an instalment, and lowers what the dashboard awaits.
 */
const MONEY = ['billing', 'cash-register', 'fees', 'dashboard'];

/**
 * A write about money. It is done once the lists on screen are up to date; a refusal often
 * means that they were not, so they are read again then too.
 */
export function useMoneyWrite<Input, Answer>(
  send: (token: string, input: Input) => Promise<Answer>,
) {
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();
  const readAgain = () =>
    Promise.all(MONEY.map((root) => client.invalidateQueries({ queryKey: [root] })));
  return useMutation({
    mutationFn: (input: Input) => send(requireToken(token), input),
    onSuccess: readAgain,
    onError: () => void readAgain(),
  });
}

const SERVER_ERROR = 500;

/** Thrown when what became of a write cannot be looked up: nobody knows more than before. */
export class UnknownOutcome extends Error {}

/**
 * No answer came, or not from the API: the money may be recorded all the same. Whoever sends it
 * again must look first.
 */
export function mayBeRecorded(error: unknown): boolean {
  if (!(error instanceof ApiError)) return error instanceof UnknownOutcome;
  const { status, code } = error;
  return (
    status === NO_ANSWER_STATUS || code === INVALID_ANSWER || (status >= SERVER_ERROR && !code)
  );
}
