'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { PayslipComponentForm } from '@/components/crud/payslip-component-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import { addPayslipLine, HR_KEY, removePayslipLine, type Payslip } from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { PayslipLineValues } from '@/lib/validation/hr.schemas';

import { useDownloadPayslip } from './download-payslip';
import { useGeneratePayslip } from './generate-payslip';
import { PAYSLIP_CHANGE, PayslipFrame } from './payslip-frame';
import { PayslipQuestions, type PayslipQuestion } from './payslip-questions';
import { PayslipSheet } from './payslip-sheet';

interface Props {
  id: string;
  onClose: () => void;
}

/** One payslip, for the direction: completed, issued, then only cancelled. */
export function PayslipWindow({ id, onClose }: Props) {
  return (
    <PayslipFrame id={id} onClose={onClose}>
      {(payslip) => <PayslipContent payslip={payslip} onClose={onClose} />}
    </PayslipFrame>
  );
}

function PayslipContent({ payslip, onClose }: { payslip: Payslip; onClose: () => void }) {
  const [question, setQuestion] = useState<PayslipQuestion | null>(null);
  const actions = { payslip, onAsk: setQuestion };
  return (
    <>
      {payslip.status === 'DRAFT' ? <Draft {...actions} /> : <Settled {...actions} />}
      {question && (
        <PayslipQuestions
          question={question}
          payslip={payslip}
          onDeleted={onClose}
          onClose={() => setQuestion(null)}
        />
      )}
    </>
  );
}

interface ContentProps {
  payslip: Payslip;
  onAsk: (question: PayslipQuestion) => void;
}

/** Adds and removes the lines; the totals come back from the server. */
function useLines(id: string) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: HR_KEY });
  const adding = useMutation({
    mutationKey: PAYSLIP_CHANGE,
    mutationFn: ({ line }: { line: PayslipLineValues; emptyForm: () => void }) =>
      addPayslipLine(requireToken(token), id, line),
    onSuccess: async (_answer, { emptyForm }) => {
      await refresh();
      emptyForm();
    },
  });
  const removing = useMutation({
    mutationKey: PAYSLIP_CHANGE,
    mutationFn: (lineId: string) => removePayslipLine(requireToken(token), id, lineId),
    onSuccess: refresh,
  });
  return {
    adding,
    removing,
    add: useSendOnce(adding.mutateAsync),
    remove: useSendOnce(removing.mutateAsync),
  };
}

function Draft({ payslip, onAsk }: ContentProps) {
  const t = useTranslations('hr.payslips');
  const tCommon = useTranslations('common');
  const { adding, removing, add, remove } = useLines(payslip.id);
  const isChanging = adding.isPending || removing.isPending;
  const isNegative = Number(payslip.netSalary) < 0;

  return (
    <div className="space-y-4">
      <PayslipSheet
        payslip={payslip}
        lineAction={({ id, label }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={tCommon('labelled', { label: tCommon('remove'), value: label })}
            disabled={isChanging}
            onClick={() => remove(id)}
          >
            {tCommon('remove')}
          </Button>
        )}
      />
      <NotSaved what={t('lineNotRemoved')} error={removing.error} />
      {isNegative && <Notice role="negative">{t('negative')}</Notice>}
      <section
        aria-label={t('addLine')}
        className="space-y-3 rounded-lg border border-hairline p-4"
      >
        <h3 className="text-base font-semibold text-foreground">{t('addEither')}</h3>
        <PayslipComponentForm
          lines={payslip.components}
          pending={adding.isPending}
          onSubmit={(line, emptyForm) => add({ line, emptyForm })}
        />
        <NotSaved what={t('lineNotAdded')} error={adding.error} />
      </section>
      <ModalActions>
        <Button
          type="button"
          variant="outline"
          disabled={isChanging}
          onClick={() => onAsk('delete')}
        >
          {tCommon('delete')}
        </Button>
        <Button type="button" disabled={isChanging || isNegative} onClick={() => onAsk('issue')}>
          {t('issue')}
        </Button>
      </ModalActions>
    </div>
  );
}

/** Issued, or cancelled since. */
function Settled({ payslip, onAsk }: ContentProps) {
  const t = useTranslations('hr.payslips');
  const tCommon = useTranslations('common');
  const { userId, period, status } = payslip;
  const download = useDownloadPayslip(payslip);
  // The draft that replaces it takes its place in this window.
  const { making, generate } = useGeneratePayslip(() => {});

  return (
    <div className="space-y-4">
      <PayslipSheet payslip={payslip} />
      {download.failure}
      <NotSaved what={t('newNotGenerated')} error={making.error} />
      <ModalActions>
        {download.button}
        {status === 'ISSUED' ? (
          <Button type="button" variant="outline" onClick={() => onAsk('cancel')}>
            {t('cancel')}
          </Button>
        ) : (
          <Button
            type="button"
            disabled={making.isPending}
            onClick={() => generate({ userId, period })}
          >
            {making.isPending ? tCommon('pleaseWait') : t('generateNew')}
          </Button>
        )}
      </ModalActions>
    </div>
  );
}
