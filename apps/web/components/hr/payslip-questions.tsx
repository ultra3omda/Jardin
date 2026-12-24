'use client';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { cancelPayslip, deletePayslip, HR_KEY, issuePayslip, type Payslip } from '@/lib/api/hr';
import { formatMoney } from '@/lib/ui/format-money';
import { ofPerson } from '@/lib/ui/of-person';

import { monthText, monthTitle } from './payslip-text';
import { ReasonDialog } from './reason-dialog';

/** What the direction is about to do with a payslip. */
export type PayslipQuestion = 'issue' | 'delete' | 'cancel';

interface Props {
  question: PayslipQuestion;
  payslip: Payslip;
  /** The draft is gone: there is nothing left to show. */
  onDeleted: () => void;
  onClose: () => void;
}

export function PayslipQuestions({ question, payslip, onDeleted, onClose }: Props) {
  const { id, employeeName, period, netSalary, currency } = payslip;
  if (question === 'issue') {
    return (
      <ConfirmedAction
        title={`Émettre la fiche de paie ${ofPerson(employeeName)} ?`}
        description={`${monthTitle(period)}, net à payer : ${formatMoney(netSalary, currency)}. ${employeeName} pourra la lire et la télécharger. Une fiche émise ne se modifie plus.`}
        confirmLabel="Émettre"
        act={(token) => issuePayslip(token, id)}
        outdates={HR_KEY}
        done="Fiche de paie émise."
        notDone="La fiche n’est pas émise."
        onDone={onClose}
        onCancel={onClose}
      />
    );
  }
  if (question === 'delete') {
    return (
      <ConfirmedAction
        title={`Supprimer le brouillon ${ofPerson(employeeName)} ?`}
        description={`La fiche de ${monthText(period)} et ses lignes sont effacées. Vous pourrez la générer de nouveau.`}
        confirmLabel="Supprimer"
        destructive
        act={(token) => deletePayslip(token, id)}
        outdates={HR_KEY}
        done="Brouillon supprimé."
        notDone="Le brouillon n’est pas supprimé."
        onDone={onDeleted}
        onCancel={onClose}
      />
    );
  }
  return (
    <ReasonDialog
      title={`Annuler la fiche de paie ${ofPerson(employeeName)} ?`}
      description={`${monthTitle(period)}. ${employeeName} lira le motif. Vous pourrez ensuite générer une nouvelle fiche pour ce mois.`}
      label="Motif de l’annulation"
      confirmLabel="Annuler la fiche"
      act={(token, reason) => cancelPayslip(token, id, reason)}
      done="Fiche de paie annulée."
      notDone="La fiche n’est pas annulée."
      onClose={onClose}
    />
  );
}
