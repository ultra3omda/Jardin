import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormSheet } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { HR_KEY, removePayslipLine, type Payslip } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { NewPayslip } from './new-payslip';
import { NotDone } from '@/components/ui/not-done';
import { PayslipDetails } from './payslip-details';
import { DownloadPayslip, PAYSLIP_CHANGE, PayslipFrame, usePayslipChanging } from './payslip-frame';
import { PayslipLineForm } from './payslip-line-form';
import { PayslipQuestions, type PayslipQuestion } from './payslip-questions';
import { useGeneratePayslip } from './use-generate-payslip';

interface PayslipWindowProps {
  /** The payslip to read; left out, one is made first. */
  id?: string;
  onClose: () => void;
}

/**
 * Makes a payslip, then completes and issues it. Both share one sheet: an iPhone does not open
 * a second one while the first is closing.
 */
export function PayslipWindow({ id: opened, onClose }: PayslipWindowProps) {
  const { t } = useTranslation();
  const [id, setId] = useState(opened);
  const isChanging = usePayslipChanging();
  return (
    <FormSheet
      visible
      title={t(id ? 'hr.payslips.one' : 'hr.payslips.generateOne')}
      onClose={onClose}
      isBusy={isChanging}
    >
      {id ? (
        <PayslipFrame id={id}>
          {(payslip) => <PayslipContent payslip={payslip} onReplaced={setId} onClose={onClose} />}
        </PayslipFrame>
      ) : (
        <NewPayslip onMade={setId} onCancel={onClose} />
      )}
    </FormSheet>
  );
}

interface PayslipContentProps {
  payslip: Payslip;
  onReplaced: (id: string) => void;
  onClose: () => void;
}

function PayslipContent({ payslip, onReplaced, onClose }: PayslipContentProps) {
  const [question, setQuestion] = useState<PayslipQuestion | null>(null);
  return (
    <View style={{ gap: 16 }}>
      {payslip.status === 'DRAFT' ? (
        <Draft payslip={payslip} onAsk={setQuestion} />
      ) : (
        <Settled payslip={payslip} onAsk={setQuestion} onReplaced={onReplaced} />
      )}
      {question ? (
        <PayslipQuestions
          question={question}
          payslip={payslip}
          onDeleted={onClose}
          onClose={() => setQuestion(null)}
        />
      ) : null}
    </View>
  );
}

interface AskProps {
  payslip: Payslip;
  onAsk: (question: PayslipQuestion) => void;
}

function Draft({ payslip, onAsk }: AskProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // A line that is being added counts too: what would be issued is not what is read here.
  const isChanging = usePayslipChanging();
  const removing = useMutation({
    mutationKey: PAYSLIP_CHANGE,
    mutationFn: (lineId: string) => removePayslipLine(payslip.id, lineId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: HR_KEY }),
  });
  const remove = useSendOnce(removing.mutateAsync);
  const isNegative = Number(payslip.netSalary) < 0;
  return (
    <>
      <PayslipDetails
        payslip={payslip}
        onRemove={(line) => remove(line.id)}
        isChanging={isChanging}
      />
      <NotDone what={t('hr.payslips.lineNotRemoved')} error={removing.error} />
      {isNegative ? <Notice tone="error" text={t('hr.payslips.negative')} /> : null}
      <PayslipLineForm payslip={payslip} />
      <SideBySide>
        <Button
          label={t('common.delete')}
          variant="secondary"
          onPress={() => onAsk('delete')}
          disabled={isChanging}
        />
        <Button
          label={t('hr.payslips.issue')}
          onPress={() => onAsk('issue')}
          disabled={isNegative || isChanging}
        />
      </SideBySide>
    </>
  );
}

function SideBySide({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {children.map((child, side) => (
        <View key={side} style={{ flex: 1 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Issued, or cancelled since: nothing in it changes any more. */
function Settled({ payslip, onAsk, onReplaced }: AskProps & { onReplaced: (id: string) => void }) {
  const { t } = useTranslation();
  const { userId, period, status } = payslip;
  const { making, generate } = useGeneratePayslip(onReplaced);
  return (
    <>
      <PayslipDetails payslip={payslip} />
      <DownloadPayslip payslip={payslip} />
      <NotDone what={t('hr.payslips.newNotGenerated')} error={making.error} />
      {status === 'ISSUED' ? (
        <Button
          label={t('hr.payslips.cancel')}
          variant="secondary"
          onPress={() => onAsk('cancel')}
        />
      ) : (
        <Button
          label={t('hr.payslips.generateNew')}
          onPress={() => generate({ userId, period })}
          loading={making.isPending}
        />
      )}
    </>
  );
}
