import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button, FormSheet } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { HR_KEY, removePayslipLine, type Payslip } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { NewPayslip } from './new-payslip';
import { NotDone } from '@/components/ui/not-done';
import { PayslipDetails } from './payslip-details';
import { DownloadPayslip, PayslipFrame } from './payslip-frame';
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
  const [id, setId] = useState(opened);
  return (
    <FormSheet visible title={id ? 'Fiche de paie' : 'Générer une fiche de paie'} onClose={onClose}>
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
  const queryClient = useQueryClient();
  const removing = useMutation({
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
        isChanging={removing.isPending}
      />
      <NotDone what="La ligne n'est pas retirée." error={removing.error} />
      {isNegative ? (
        <Notice
          tone="error"
          text="Le net à payer est négatif : les retenues dépassent le brut. Corrigez les lignes pour pouvoir émettre la fiche."
        />
      ) : null}
      <PayslipLineForm payslip={payslip} />
      <SideBySide>
        <Button label="Supprimer" variant="secondary" onPress={() => onAsk('delete')} />
        <Button
          label="Émettre"
          onPress={() => onAsk('issue')}
          disabled={isNegative || removing.isPending}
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
  const { userId, period, status } = payslip;
  const { making, generate } = useGeneratePayslip(onReplaced);
  return (
    <>
      <PayslipDetails payslip={payslip} />
      <DownloadPayslip payslip={payslip} />
      <NotDone what="La nouvelle fiche n'est pas générée." error={making.error} />
      {status === 'ISSUED' ? (
        <Button label="Annuler la fiche" variant="secondary" onPress={() => onAsk('cancel')} />
      ) : (
        <Button
          label="Générer une nouvelle fiche"
          onPress={() => generate({ userId, period })}
          loading={making.isPending}
        />
      )}
    </>
  );
}
