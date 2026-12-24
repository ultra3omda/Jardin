'use client';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { answerLeave, cancelLeave, HR_KEY, type LeaveRequest } from '@/lib/api/hr';
import { ofPerson } from '@/lib/ui/of-person';

import { LEAVE_TYPE_LABELS } from './labels';
import { useLeaveBalance } from './leave-balance';
import { balanceText, whenOff } from './leave-text';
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

export function LeaveQuestions({
  question,
  onClose,
}: { question: LeaveQuestion } & Pick<Props, 'onClose'>) {
  const { kind, leave } = question;
  if (kind === 'approve') return <Approval leave={leave} onClose={onClose} />;
  if (kind === 'refuse') return <Refusal leave={leave} onClose={onClose} />;
  return <CancelLeave leave={leave} onClose={onClose} />;
}

function Approval({ leave, onClose }: Props) {
  const { id, userId, employeeName, type, startDate } = leave;
  const balance = useLeaveBalance({
    userId,
    year: startDate.slice(0, 4),
    isNeeded: type === 'PAID',
  });
  const sentences = [
    `${LEAVE_TYPE_LABELS[type]} ${whenOff(leave)}.`,
    balance && balanceText(balance),
    `${employeeName} reçoit une notification.`,
  ];
  return (
    <ConfirmedAction
      title={`Approuver le congé ${ofPerson(employeeName)} ?`}
      description={sentences.filter(Boolean).join(' ')}
      confirmLabel="Approuver"
      act={(token) => answerLeave(token, id, { status: 'APPROVED' })}
      outdates={HR_KEY}
      done="Congé approuvé."
      notDone="Le congé n’est pas approuvé."
      onDone={onClose}
      onCancel={onClose}
    />
  );
}

function Refusal({ leave, onClose }: Props) {
  const { id, employeeName, type } = leave;
  return (
    <ReasonDialog
      title={`Refuser le congé ${ofPerson(employeeName)} ?`}
      description={`${LEAVE_TYPE_LABELS[type]} ${whenOff(leave)}. ${employeeName} lira le motif du refus.`}
      label="Motif du refus"
      confirmLabel="Refuser"
      act={(token, reviewNote) => answerLeave(token, id, { status: 'REJECTED', reviewNote })}
      done="Congé refusé."
      notDone="Le congé n’est pas refusé."
      onClose={onClose}
    />
  );
}

/** Takes back a request nobody has answered, or a leave that was accepted. */
function CancelLeave({ leave, onClose }: Props) {
  const { id, employeeName, status } = leave;
  const isAccepted = status === 'APPROVED';
  const what = isAccepted ? 'le congé' : 'la demande';
  const consequence = isAccepted
    ? 'Les jours ne sont plus décomptés ; le congé reste dans la liste, marqué « Annulé ».'
    : 'Elle disparaît de la liste.';
  return (
    <ConfirmAction
      title={`Annuler ${what} ${ofPerson(employeeName)} ?`}
      description={`Congé ${whenOff(leave)}. ${consequence} ${employeeName} reçoit une notification.`}
      confirmLabel={`Annuler ${what}`}
      cancelLabel="Retour"
      destructive
      action={(token) => cancelLeave(token, id)}
      refresh={HR_KEY}
      done={isAccepted ? 'Congé annulé.' : 'Demande annulée.'}
      onClose={onClose}
    />
  );
}
