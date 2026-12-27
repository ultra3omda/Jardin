import { useTranslation } from 'react-i18next';

import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { HR_KEY, cancelPayslip, deletePayslip, issuePayslip, type Payslip } from '@/lib/api/hr';
import { formatAmount } from '@/lib/school/money';
import { ReasonSheet } from './reason-sheet';
import { recorded } from './recorded';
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
  const { t } = useTranslation();
  const { id, employeeName, period, netSalary, currency } = payslip;
  const whose = { name: employeeName, month: monthText(period) };
  if (question === 'issue') {
    const net = formatAmount(Number(netSalary), currency);
    return (
      <ConfirmedAction
        title={t('hr.payslips.issueQuestion')}
        message={t('hr.payslips.issueText', { ...whose, net })}
        confirmLabel={t('hr.payslips.issue')}
        act={() => recorded(issuePayslip(id))}
        outdates={HR_KEY}
        notDone={t('hr.payslips.notIssued')}
        onClose={onClose}
      />
    );
  }
  if (question === 'delete') {
    return (
      <DeleteDialog
        title={t('hr.payslips.deleteQuestion')}
        consequence={t('hr.payslips.deleteText', whose)}
        remove={() => deletePayslip(id)}
        refresh={[HR_KEY]}
        onClose={(isRemoved) => (isRemoved ? onDeleted() : onClose())}
      />
    );
  }
  return (
    <ReasonSheet
      title={t('hr.payslips.cancelQuestion')}
      description={t('hr.payslips.cancelText', whose)}
      label={t('hr.payslips.cancelReason')}
      confirmLabel={t('hr.payslips.cancel')}
      act={(reason) => cancelPayslip(id, reason)}
      onClose={onClose}
    />
  );
}
