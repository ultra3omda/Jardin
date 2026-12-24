import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError, isNetworkError } from './client';

/** What shows money: a payment in cash changes the invoices and the cash desk at once. */
const MONEY = [['billing'], ['cash-register']];

/**
 * A write about money. What is on screen is read again afterwards, and after a refusal too:
 * it often means that the screen was out of date.
 */
export function useMoneyWrite<Input, Answer>(send: (input: Input) => Promise<Answer>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSettled: () => {
      for (const queryKey of MONEY) void client.invalidateQueries({ queryKey });
    },
  });
}

const SERVER_ERROR = 500;

/** Thrown when what became of a write cannot be looked up: nobody knows more than before. */
export class UnknownOutcome extends Error {}

/**
 * No answer came, or not from the API: the money may be recorded all the same. Whoever
 * sends it again must look first.
 */
export function mayBeRecorded(error: Error): boolean {
  if (error instanceof UnknownOutcome || isNetworkError(error)) return true;
  return error instanceof ApiError && error.status >= SERVER_ERROR && !error.code;
}
