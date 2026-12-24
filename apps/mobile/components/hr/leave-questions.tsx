import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { HR_KEY, answerLeave, cancelLeave, useLeaveBalance, type LeaveRequest } from '@/lib/api/hr';
import { LEAVE_TYPE_LABELS } from './labels';
import { ReasonSheet } from './reason-sheet';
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

/** Who asks, and for what: "Sonia Ayari, congé payé du 04/01/2027 au 06/01/2027." */
function whatIsAsked(leave: LeaveRequest): string {
  const type = LEAVE_TYPE_LABELS[leave.type].toLowerCase();
  return `${leave.employeeName}, ${type} ${daysOff(leave)}.`;
}

const isTold = ({ employeeName }: LeaveRequest) => `${employeeName} reçoit une notification.`;

function Approval({ leave, onClose }: Props) {
  const { id, userId, type, startDate } = leave;
  const isPaid = type === 'PAID';
  const { data: balance } = useLeaveBalance({
    userId,
    year: startDate.slice(0, 4),
    isNeeded: isPaid,
  });
  return (
    <ConfirmedAction
      title="Approuver ce congé ?"
      message={[whatIsAsked(leave), isPaid && balance && balanceText(balance), isTold(leave)]
        .filter(Boolean)
        .join(' ')}
      confirmLabel="Approuver"
      act={() => answerLeave(id, { status: 'APPROVED' })}
      outdates={HR_KEY}
      notDone="Le congé n'est pas approuvé."
      onClose={onClose}
    />
  );
}

function Refusal({ leave, onClose }: Props) {
  return (
    <ReasonSheet
      title="Refuser ce congé"
      description={`${whatIsAsked(leave)} ${leave.employeeName} lira le motif du refus.`}
      label="Motif du refus"
      confirmLabel="Refuser"
      act={(reviewNote) => answerLeave(leave.id, { status: 'REJECTED', reviewNote })}
      onClose={onClose}
    />
  );
}

/** Takes back a request nobody has answered, or a leave that was accepted. */
function CancelLeave({ leave, onClose }: Props) {
  const isAccepted = leave.status === 'APPROVED';
  const consequence = isAccepted
    ? 'Les jours ne sont plus décomptés ; le congé reste dans la liste, marqué « Annulé ».'
    : 'La demande disparaît de la liste.';
  return (
    <ConfirmedAction
      title={isAccepted ? 'Annuler ce congé ?' : 'Annuler cette demande ?'}
      message={`${whatIsAsked(leave)} ${consequence} ${isTold(leave)}`}
      confirmLabel={isAccepted ? 'Annuler le congé' : 'Annuler la demande'}
      cancelLabel="Retour"
      destructive
      act={() => cancelLeave(leave.id)}
      outdates={HR_KEY}
      notDone="Rien n'est annulé."
      onClose={onClose}
    />
  );
}
