'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Modal } from '@/components/ui/modal';
import { simulatePay, type PaySimulation } from '@/lib/api/pay-simulation';
import { useSchoolClock } from '@/lib/api/school-clock';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import {
  firstPayToSimulate,
  payToSimulate,
  type PaySimulationValues,
} from '@/lib/validation/pay-simulation.schemas';

import { SimulationForm } from './simulation-form';
import { SimulationResult } from './simulation-result';

const MONTH_LENGTH = 'YYYY-MM'.length;

/** What is typed, then what it gives; going back finds it as it was typed. */
export function SimulationWindow({ onClose }: { onClose: () => void }) {
  const t = useTranslations('paySimulation');
  const token = useAuthStore((s) => s.accessToken);
  const today = useSchoolClock().today();
  const [typed, setTyped] = useState(firstPayToSimulate(today.slice(0, MONTH_LENGTH)));
  const [result, setResult] = useState<PaySimulation | null>(null);
  const working = useMutation({
    mutationFn: (values: PaySimulationValues) =>
      simulatePay(requireToken(token), payToSimulate(values)),
    onSuccess: (simulation, values) => {
      setTyped(values);
      setResult(simulation);
    },
  });
  const calculate = useSendOnce(working.mutateAsync);

  return (
    <Modal open size="xl" title={t('title')} onClose={onClose} isBusy={working.isPending}>
      {result ? (
        <SimulationResult result={result} onChange={() => setResult(null)} onClose={onClose} />
      ) : (
        <SimulationForm
          typed={typed}
          today={today}
          pending={working.isPending}
          notDone={<NotSaved what={t('notCalculated')} error={working.error} />}
          onSubmit={calculate}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}
