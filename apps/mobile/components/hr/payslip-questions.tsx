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

const TO_A_READER = {
  issue: 'hr.payslips.issueText',
  cancel: 'hr.payslips.cancelText',
} as const;

/** They read nothing here any more: the school tells them, and hands them the payslip. */
const TO_A_CLOSED_ACCOUNT = {
  issue: 'hr.payslips.issueTextLeft',
  cancel: 'hr.payslips.cancelTextLeft',
} as const;

/** They never open Klasso: the school hands them the payslip as well. */
const WITHOUT_ACCESS = {
  issue: 'hr.payslips.issueTextNoAccess',
  cancel: 'hr.payslips.cancelTextNoAccess',
} as const;

function textsFor({ employeeActive, employeeHasAccess }: Payslip) {
  if (!employeeHasAccess) return WITHOUT_ACCESS;
  return employeeActive ? TO_A_READER : TO_A_CLOSED_ACCOUNT;
}

export function PayslipQuestions({ question, payslip, onDeleted, onClose }: PayslipQuestionsProps) {
  const { t } = useTranslation();
  const { id, employeeName, period, netSalary, currency } = payslip;
  const says = textsFor(payslip);
  const whose = { name: employeeName, month: monthText(period) };
  if (question === 'issue') {
    const net = formatAmount(Number(netSalary), currency);
    return (
      <ConfirmedAction
        title={t('hr.payslips.issueQuestion')}
        message={t(says.issue, { ...whose, net })}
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
      description={t(says.cancel, whose)}
      label={t('hr.payslips.cancelReason')}
      confirmLabel={t('hr.payslips.cancel')}
      cancelLabel={t('common.back')}
      destructive
      act={(reason) => cancelPayslip(id, reason)}
      onClose={onClose}
    />
  );
}
