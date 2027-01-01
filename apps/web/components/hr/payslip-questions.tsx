'use client';

import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { cancelPayslip, deletePayslip, HR_KEY, issuePayslip, type Payslip } from '@/lib/api/hr';
import { useFormats } from '@/lib/i18n/use-formats';

import { useWhose } from './payslip-text';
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

/** Who reads the payslip here. The others are handed it: they have left, or never open Klasso. */
const TEXTS = {
  reader: { issue: 'issueText', cancel: 'cancelText' },
  closed: { issue: 'issueTextLeft', cancel: 'cancelTextLeft' },
  none: { issue: 'issueTextNoAccess', cancel: 'cancelTextNoAccess' },
} as const;

function readerOf({ employeeActive, employeeHasAccess }: Payslip): keyof typeof TEXTS {
  if (!employeeHasAccess) return 'none';
  return employeeActive ? 'reader' : 'closed';
}

export function PayslipQuestions({ question, payslip, onDeleted, onClose }: Props) {
  const t = useTranslations('hr.payslips');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const whose = useWhose(payslip);
  const { id, netSalary, currency } = payslip;
  const says = TEXTS[readerOf(payslip)];
  if (question === 'issue') {
    return (
      <ConfirmedAction
        title={t('issueQuestion')}
        description={t(says.issue, {
          ...whose,
          net: money(netSalary, currency),
        })}
        confirmLabel={t('issue')}
        act={(token) => issuePayslip(token, id)}
        outdates={HR_KEY}
        done={t('issued')}
        notDone={t('notIssued')}
        onDone={onClose}
        onCancel={onClose}
      />
    );
  }
  if (question === 'delete') {
    return (
      <ConfirmedAction
        title={t('deleteQuestion')}
        description={t('deleteText', whose)}
        confirmLabel={tCommon('delete')}
        destructive
        act={(token) => deletePayslip(token, id)}
        outdates={HR_KEY}
        done={t('draftDeleted')}
        notDone={t('draftNotDeleted')}
        onDone={onDeleted}
        onCancel={onClose}
      />
    );
  }
  return (
    <ReasonDialog
      title={t('cancelQuestion')}
      description={t(says.cancel, whose)}
      label={t('cancelReason')}
      confirmLabel={t('cancel')}
      act={(token, reason) => cancelPayslip(token, id, reason)}
      done={t('cancelled')}
      notDone={t('notCancelled')}
      onClose={onClose}
    />
  );
}
