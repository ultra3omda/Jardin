'use client';

import { getLeaveBalance, HR_KEY, type LeaveBalance } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { balanceText } from './leave-text';

/** The paid leave of somebody this year; of the person who is signed in without `userId`. */
export function useLeaveBalance(userId?: string): LeaveBalance | undefined {
  const me = useAuthStore((s) => s.user?.id);
  const { data } = useResource([...HR_KEY, 'leaves', 'balance', userId ?? me], (token) =>
    getLeaveBalance(token, userId),
  );
  return data;
}

/** One line about it, under the choice of the person. Nothing while it is not known. */
export function LeaveBalanceLine({ userId }: { userId?: string }) {
  const balance = useLeaveBalance(userId);
  return (
    <p role="status" className="min-h-5 text-sm text-ink-500">
      {balance && balanceText(balance)}
    </p>
  );
}
