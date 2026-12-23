import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { HR_KEY, cancelPayslip, deletePayslip, issuePayslip, type Payslip } from '@/lib/api/hr';
import { formatAmount } from '@/lib/school/money';
import { ReasonSheet } from './reason-sheet';
import { monthText } from './texts';

/** What the direction is about to do with a payslip. */
export type PayslipQuestion = 'issue' | 'delete' | 'cancel';

interface PayslipQuestionsProps {
  question: PayslipQuestion;
  payslip: Payslip;
  /** The draft is gone: there is nothing left to show. */
  onDeleted: () => void;
  onClose: () => void;
}

export function PayslipQuestions({ question, payslip, onDeleted, onClose }: PayslipQuestionsProps) {
  const { id, employeeName, period, netSalary, currency } = payslip;
  const whose = `${employeeName}, ${monthText(period)}.`;
  if (question === 'issue') {
    const net = formatAmount(Number(netSalary), currency);
    return (
      <ConfirmedAction
        title="Émettre cette fiche de paie ?"
        message={`${whose} Net à payer : ${net}. ${employeeName} pourra la lire et la télécharger. Une fiche émise ne se modifie plus.`}
        confirmLabel="Émettre"
        act={() => issuePayslip(id)}
        outdates={HR_KEY}
        notDone="La fiche n'est pas émise."
        onClose={onClose}
      />
    );
  }
  if (question === 'delete') {
    return (
      <DeleteDialog
        title="Supprimer ce brouillon ?"
        consequence={`${whose} La fiche et ses lignes sont effacées. Vous pourrez la générer de nouveau.`}
        remove={() => deletePayslip(id)}
        refresh={[HR_KEY]}
        onClose={(isRemoved) => (isRemoved ? onDeleted() : onClose())}
      />
    );
  }
  return (
    <ReasonSheet
      title="Annuler cette fiche de paie"
      description={`${whose} ${employeeName} lira le motif. Vous pourrez ensuite générer une nouvelle fiche pour ce mois.`}
      label="Motif de l'annulation"
      confirmLabel="Annuler la fiche"
      act={(reason) => cancelPayslip(id, reason)}
      onClose={onClose}
    />
  );
}
