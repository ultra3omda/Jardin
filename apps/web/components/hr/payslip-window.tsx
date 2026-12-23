'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { PayslipComponentForm } from '@/components/crud/payslip-component-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { addPayslipLine, getPayslip, HR_KEY, removePayslipLine, type Payslip } from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { ofPerson } from '@/lib/ui/of-person';
import type { PayslipLineValues } from '@/lib/validation/hr.schemas';

import { useDownloadPayslip } from './download-payslip';
import { useGeneratePayslip } from './generate-payslip';
import { PayslipQuestions, type PayslipQuestion } from './payslip-questions';
import { PayslipSheet } from './payslip-sheet';
import { monthTitle } from './payslip-text';

interface Props {
  id: string;
  onClose: () => void;
}

/** One payslip, for the direction: completed, issued, then only cancelled. */
export function PayslipWindow({ id, onClose }: Props) {
  const { data, isError, refetch } = useResource([...HR_KEY, 'payslips', id], (token) =>
    getPayslip(token, id),
  );
  return (
    <Modal
      open
      size="xl"
      title={data ? `Fiche de paie ${ofPerson(data.employeeName)}` : 'Fiche de paie'}
      description={data && monthTitle(data.period)}
      onClose={onClose}
      // A line may have been typed.
      dismissible={data?.status !== 'DRAFT'}
    >
      {data ? (
        <PayslipContent payslip={data} onClose={onClose} />
      ) : isError ? (
        <ErrorRetry message="Impossible de charger cette fiche de paie." onRetry={refetch} />
      ) : (
        <Skeleton className="h-64" />
      )}
    </Modal>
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
    mutationFn: ({ line }: { line: PayslipLineValues; emptyForm: () => void }) =>
      addPayslipLine(requireToken(token), id, line),
    onSuccess: async (_answer, { emptyForm }) => {
      await refresh();
      emptyForm();
    },
  });
  const removing = useMutation({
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
            aria-label={`Retirer ${label}`}
            disabled={isChanging}
            onClick={() => remove(id)}
          >
            Retirer
          </Button>
        )}
      />
      <NotSaved what="La ligne n’est pas retirée." error={removing.error} />
      {isNegative && (
        <p role="alert" className="text-sm text-destructive">
          Le net à payer est négatif : les retenues dépassent le brut. Corrigez les lignes pour
          pouvoir émettre la fiche.
        </p>
      )}
      <section aria-label="Ajouter une ligne" className="space-y-3 rounded-lg border p-4">
        <h3 className="text-sm font-semibold text-navy-900">Ajouter un gain ou une retenue</h3>
        <PayslipComponentForm
          lines={payslip.components}
          pending={adding.isPending}
          onSubmit={(line, emptyForm) => add({ line, emptyForm })}
        />
        <NotSaved what="La ligne n’est pas ajoutée." error={adding.error} />
      </section>
      <ModalActions>
        <Button
          type="button"
          variant="outline"
          disabled={isChanging}
          onClick={() => onAsk('delete')}
        >
          Supprimer
        </Button>
        <Button type="button" disabled={isChanging || isNegative} onClick={() => onAsk('issue')}>
          Émettre
        </Button>
      </ModalActions>
    </div>
  );
}

/** Issued, or cancelled since. */
function Settled({ payslip, onAsk }: ContentProps) {
  const { userId, period, status } = payslip;
  const download = useDownloadPayslip(payslip);
  // The draft that replaces it takes its place in this window.
  const { making, generate } = useGeneratePayslip(() => {});

  return (
    <div className="space-y-4">
      <PayslipSheet payslip={payslip} />
      {download.failure}
      <NotSaved what="La nouvelle fiche n’est pas générée." error={making.error} />
      <ModalActions>
        {download.button}
        {status === 'ISSUED' ? (
          <Button type="button" variant="outline" onClick={() => onAsk('cancel')}>
            Annuler la fiche
          </Button>
        ) : (
          <Button
            type="button"
            disabled={making.isPending}
            onClick={() => generate({ userId, period })}
          >
            {making.isPending ? 'Veuillez patienter…' : 'Générer une nouvelle fiche'}
          </Button>
        )}
      </ModalActions>
    </div>
  );
}
