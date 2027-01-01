'use client';

import type { ContractStanding } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';
import type { LeaveStatus, PayslipStatus } from '@/lib/api/hr';

import { CONTRACT_STANDINGS, LEAVE_STATUSES, nameOf, PAYSLIP_STATUSES } from './labels';

// The states of the staff file: a shape, a word and the colour of what they mean.

/** What the database calls a contract that runs, and one that is over. */
const AS_STORED = { RUNNING: 'ACTIVE', OVER: 'ENDED' } as const;

/** Where a contract stands today. One that has not started is planned: the database has no word for it. */
export function ContractChip({ standing }: { standing: ContractStanding }) {
  const t = useTranslations('hr');
  const word = t(CONTRACT_STANDINGS[standing]);
  if (standing === 'COMING') return <StatusChip role="info">{word}</StatusChip>;
  return (
    <StatusChip domain="contract" value={AS_STORED[standing]}>
      {word}
    </StatusChip>
  );
}

export function LeaveChip({ status }: { status: LeaveStatus }) {
  const t = useTranslations('hr');
  return (
    <StatusChip domain="leave" value={status}>
      {nameOf(LEAVE_STATUSES, status, t)}
    </StatusChip>
  );
}

export function PayslipChip({ status }: { status: PayslipStatus }) {
  const t = useTranslations('hr');
  return (
    <StatusChip domain="payslip" value={status}>
      {nameOf(PAYSLIP_STATUSES, status, t)}
    </StatusChip>
  );
}
