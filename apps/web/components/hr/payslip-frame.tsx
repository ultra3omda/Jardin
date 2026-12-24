'use client';

import { useIsMutating } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { getPayslip, HR_KEY, type Payslip } from '@/lib/api/hr';
import { useResource } from '@/lib/hooks/use-resource';

import { useMonths } from './payslip-text';

/** The name of the requests that change a payslip: its window waits for their answers. */
export const PAYSLIP_CHANGE = [...HR_KEY, 'payslips', 'change'] as const;

interface Props {
  id: string;
  onClose: () => void;
  /** What can be read and done, once the payslip is there. */
  children: (payslip: Payslip) => ReactNode;
}

/** The window that reads one payslip. */
export function PayslipFrame({ id, onClose, children }: Props) {
  const t = useTranslations('hr.payslips');
  const { monthTitle } = useMonths();
  const { data, isError, refetch } = useResource([...HR_KEY, 'payslips', id], (token) =>
    getPayslip(token, id),
  );
  const isChanging = useIsMutating({ mutationKey: PAYSLIP_CHANGE }) > 0;
  return (
    <Modal
      open
      size="xl"
      title={data ? t('oneOf', { name: data.employeeName }) : t('one')}
      description={data && monthTitle(data.period)}
      onClose={onClose}
      // A line may have been typed in a draft.
      dismissible={data?.status !== 'DRAFT'}
      isBusy={isChanging}
    >
      {data ? (
        children(data)
      ) : isError ? (
        <ErrorRetry message={t('oneNotLoaded')} onRetry={refetch} />
      ) : (
        <Skeleton className="h-64" />
      )}
    </Modal>
  );
}
