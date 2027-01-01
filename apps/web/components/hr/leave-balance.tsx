'use client';

import { type BalanceRequest, getLeaveBalance, HR_KEY, type LeaveBalance } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { useBalanceText } from './leave-text';

/** The paid leave of somebody in a year; `isNeeded` is false for a leave of another kind. */
export function useLeaveBalance({
  userId,
  year,
  isNeeded = true,
}: BalanceRequest & { isNeeded?: boolean } = {}): { balance?: LeaveBalance; isUnknown: boolean } {
  const me = useAuthStore((s) => s.user?.id);
  const { data, isError } = useResource(
    [...HR_KEY, 'leaves', 'balance', userId ?? me, year],
    (token) => getLeaveBalance(token, { userId, year }),
    { enabled: isNeeded },
  );
  return { balance: isNeeded ? data : undefined, isUnknown: isNeeded && isError };
}

/** While a day is typed, a browser already gives `0002-01-04` after the first figure of its year. */
const WHOLE_YEAR = /^20\d\d/;

/**
 * One line about it, under the choice of the person: of the year in which the leave starts, or of
 * the year in progress. Nothing while it is not known.
 */
export function LeaveBalanceLine({ userId, startDate }: { userId?: string; startDate: string }) {
  const [year] = WHOLE_YEAR.exec(startDate) ?? [];
  const balance = useLeaveBalance({ userId, year }).balance;
  const balanceText = useBalanceText();
  return (
    <p role="status" className="min-h-5 text-sm tabular-nums text-muted-foreground">
      {balance && balanceText(balance)}
    </p>
  );
}
