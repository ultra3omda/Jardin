'use client';

import { useTranslations } from 'next-intl';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { answerLeave, cancelLeave, HR_KEY, type LeaveRequest } from '@/lib/api/hr';

import { LEAVE_STATUSES, LEAVE_TYPES, nameOf } from './labels';
import { useLeaveBalance } from './leave-balance';
import { useBalanceText, useDaysOff } from './leave-text';
import { ReasonDialog } from './reason-dialog';

/** What the direction decides about a leave. */
export interface LeaveQuestion {
  kind: 'approve' | 'refuse' | 'cancel';
  leave: LeaveRequest;
}

interface Props {
  leave: LeaveRequest;
  onClose: () => void;
}

/** Nothing is sent to somebody who has left, nor to somebody who never opens Klasso. */
const isToldTo = ({ employeeActive, employeeHasAccess }: LeaveRequest): boolean =>
  employeeActive && employeeHasAccess;

export function LeaveQuestions({
  question,
  onClose,
}: { question: LeaveQuestion } & Pick<Props, 'onClose'>) {
  const { kind, leave } = question;
  if (kind === 'approve') return <Approval leave={leave} onClose={onClose} />;
  if (kind === 'refuse') return <Refusal leave={leave} onClose={onClose} />;
  return <CancelLeave leave={leave} onClose={onClose} />;
}

/** What a question is about: « Congé payé du 04/01/2027 au 06/01/2027, pour Salma Gharbi. » */
function useWhatWasAsked({ leave }: Pick<Props, 'leave'>): string {
  const t = useTranslations('hr');
  const daysOff = useDaysOff();
  return t('leave.asked', {
    type: nameOf(LEAVE_TYPES, leave.type, t),
    days: daysOff(leave),
    name: leave.employeeName,
  });
}

function Approval({ leave, onClose }: Props) {
  const t = useTranslations('hr');
  const { id, userId, employeeName: name, type, startDate } = leave;
  const balanceText = useBalanceText();
  const { balance, isUnknown } = useLeaveBalance({
    userId,
    year: startDate.slice(0, 4),
    isNeeded: type === 'PAID',
  });
  const sentences = [
    useWhatWasAsked({ leave }),
    balance && balanceText(balance),
    isUnknown && t('leave.balanceUnknown'),
    isToldTo(leave) && t('leave.told', { name }),
  ];
  return (
    <ConfirmedAction
      title={t('leave.approveQuestion')}
      description={sentences.filter(Boolean).join(' ')}
      confirmLabel={t('leave.approve')}
      act={(token) => answerLeave(token, id, { status: 'APPROVED' })}
      outdates={HR_KEY}
      done={t('leave.approved')}
      notDone={t('leave.notApproved')}
      onDone={onClose}
      onCancel={onClose}
    />
  );
}

function Refusal({ leave, onClose }: Props) {
  const t = useTranslations('hr');
  const { id, employeeName: name } = leave;
  return (
    <ReasonDialog
      title={t('leave.refuseQuestion')}
      description={`${useWhatWasAsked({ leave })} ${isToldTo(leave) ? t('leave.readsRefusal', { name }) : ''}`.trim()}
      label={t('leave.refusalReason')}
      confirmLabel={t('leave.refuse')}
      act={(token, reviewNote) => answerLeave(token, id, { status: 'REJECTED', reviewNote })}
      done={t('leave.refused')}
      notDone={t('leave.notRefused')}
      onClose={onClose}
    />
  );
}

/** Takes back a request nobody has answered, or a leave that was accepted. */
function CancelLeave({ leave, onClose }: Props) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { id, employeeName: name, status } = leave;
  const isAccepted = status === 'APPROVED';
  const isMine = useAuthStore((s) => s.user?.id) === leave.userId;
  const sentences = [
    useWhatWasAsked({ leave }),
    isAccepted
      ? t('leave.cancelLeaveText', { status: t(LEAVE_STATUSES.CANCELLED) })
      : t('leave.cancelRequestText'),
    !isMine && isToldTo(leave) && t('leave.told', { name }),
  ];
  return (
    <ConfirmAction
      title={t(isAccepted ? 'leave.cancelLeaveQuestion' : 'leave.cancelRequestQuestion')}
      description={sentences.filter(Boolean).join(' ')}
      confirmLabel={t(isAccepted ? 'leave.cancelLeave' : 'leave.cancelRequest')}
      cancelLabel={tCommon('back')}
      destructive
      action={(token) => cancelLeave(token, id)}
      refresh={HR_KEY}
      done={t(isAccepted ? 'leave.leaveCancelled' : 'leave.requestCancelled')}
      onClose={onClose}
    />
  );
}
