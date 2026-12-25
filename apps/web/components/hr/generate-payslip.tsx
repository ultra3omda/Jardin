'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { PayslipGenerateForm } from '@/components/crud/payslip-generate-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import { generatePayslip, HR_KEY } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

import { EmployeesNotLoaded } from './employees-not-loaded';
import { PAYSLIP_CHANGE } from './payslip-frame';
import { employeeOption, payableIn, useEmployees } from './use-employees';

const MONTH_LENGTH = 'YYYY-MM'.length;

/** Makes the draft of a month, from the contract that was in force. */
export function useGeneratePayslip(onMade: (id: string) => void) {
  const t = useTranslations('hr.payslips');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const making = useMutation({
    mutationKey: PAYSLIP_CHANGE,
    mutationFn: (wanted: { userId: string; period: string }) =>
      generatePayslip(requireToken(token), wanted),
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success(t('generated'));
      onMade(id);
    },
  });
  return { making, generate: useSendOnce(making.mutateAsync) };
}

interface Props {
  onMade: (id: string) => void;
  onClose: () => void;
}

export function GeneratePayslip({ onMade, onClose }: Props) {
  const t = useTranslations('hr.payslips');
  const clock = useSchoolClock();
  const { active, former, isError, refetch } = useEmployees();
  const { making, generate } = useGeneratePayslip(onMade);

  return (
    <CrudModal
      open
      title={t('generateOne')}
      onClose={onClose}
      dismissible={false}
      isBusy={making.isPending}
    >
      {isError && <EmployeesNotLoaded onRetry={refetch} />}
      <PayslipGenerateForm
        period={clock.today().slice(0, MONTH_LENGTH)}
        employees={active.map(employeeOption)}
        formerOf={(period) => payableIn(period, former).map(employeeOption)}
        pending={making.isPending}
        notSaved={<NotSaved what={t('notGenerated')} error={making.error} />}
        onSubmit={generate}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
