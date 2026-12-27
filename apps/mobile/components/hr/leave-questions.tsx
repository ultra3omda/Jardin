import { useTranslation } from 'react-i18next';

import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { HR_KEY, answerLeave, cancelLeave, useLeaveBalance, type LeaveRequest } from '@/lib/api/hr';
import i18n from '@/lib/i18n';
import { LEAVE_STATUSES, LEAVE_TYPES, nameOf } from './labels';
import { ReasonSheet } from './reason-sheet';
import { recorded } from './recorded';
import { balanceText, daysOff } from './texts';

/** What the direction decides about a leave. */
export type LeaveDecision = 'approve' | 'refuse' | 'cancel';

export interface LeaveQuestion {
  decision: LeaveDecision;
  leave: LeaveRequest;
}

interface Props {
  leave: LeaveRequest;
  onClose: () => void;
}

export function LeaveQuestions({
  question: { decision, leave },
  onClose,
}: {
  question: LeaveQuestion;
  onClose: () => void;
}) {
  if (decision === 'approve') return <Approval leave={leave} onClose={onClose} />;
  if (decision === 'refuse') return <Refusal leave={leave} onClose={onClose} />;
  return <CancelLeave leave={leave} onClose={onClose} />;
}

/** What is asked, and by whom: « Congé payé du 04/01/2027 au 06/01/2027, pour Sonia Ayari. » */
function whatIsAsked(leave: LeaveRequest): string {
  return i18n.t('hr.leave.asked', {
    type: nameOf(LEAVE_TYPES, leave.type),
    days: daysOff(leave),
    name: leave.employeeName,
  });
}

const isTold = ({ employeeName: name }: LeaveRequest) => i18n.t('hr.leave.told', { name });

function Approval({ leave, onClose }: Props) {
  const { t } = useTranslation();
  const { id, userId, type, startDate } = leave;
  const isPaid = type === 'PAID';
  const { data: balance } = useLeaveBalance({
    userId,
    year: startDate.slice(0, 4),
    isNeeded: isPaid,
  });
  return (
    <ConfirmedAction
      title={t('hr.leave.approveQuestion')}
      message={[whatIsAsked(leave), isPaid && balance && balanceText(balance), isTold(leave)]
        .filter(Boolean)
        .join(' ')}
      confirmLabel={t('hr.leave.approve')}
      act={() => recorded(answerLeave(id, { status: 'APPROVED' }))}
      outdates={HR_KEY}
      notDone={t('hr.leave.notApproved')}
      onClose={onClose}
    />
  );
}

function Refusal({ leave, onClose }: Props) {
  const { t } = useTranslation();
  const whoReads = t('hr.leave.readsRefusal', { name: leave.employeeName });
  return (
    <ReasonSheet
      title={t('hr.leave.refuseQuestion')}
      description={`${whatIsAsked(leave)} ${whoReads}`}
      label={t('hr.leave.refusalReason')}
      confirmLabel={t('hr.leave.refuse')}
      act={(reviewNote) => answerLeave(leave.id, { status: 'REJECTED', reviewNote })}
      onClose={onClose}
    />
  );
}

/** Takes back a request nobody has answered, or a leave that was accepted. */
function CancelLeave({ leave, onClose }: Props) {
  const { t } = useTranslation();
  const isAccepted = leave.status === 'APPROVED';
  const consequence = isAccepted
    ? t('hr.leave.cancelLeaveText', { status: nameOf(LEAVE_STATUSES, 'CANCELLED') })
    : t('hr.leave.cancelRequestText');
  return (
    <ConfirmedAction
      title={t(isAccepted ? 'hr.leave.cancelLeaveQuestion' : 'hr.leave.cancelRequestQuestion')}
      message={`${whatIsAsked(leave)} ${consequence} ${isTold(leave)}`}
      confirmLabel={t(isAccepted ? 'hr.leave.cancelLeave' : 'hr.leave.cancelRequest')}
      cancelLabel={t('common.back')}
      destructive
      act={() => recorded(cancelLeave(leave.id))}
      outdates={HR_KEY}
      notDone={t('hr.leave.nothingCancelled')}
      onClose={onClose}
    />
  );
}
