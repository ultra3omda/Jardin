'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { employeeOption, useEmployees } from './use-employees';

const MONTH_LENGTH = 'YYYY-MM'.length;

/** Makes the draft of a month, from the contract that was in force. */
export function useGeneratePayslip(onMade: (id: string) => void) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const making = useMutation({
    mutationFn: (wanted: { userId: string; period: string }) =>
      generatePayslip(requireToken(token), wanted),
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success('Fiche de paie générée. Elle reste un brouillon jusqu’à son émission.');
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
  const clock = useSchoolClock();
  const { active, former, isError, refetch } = useEmployees();
  const { making, generate } = useGeneratePayslip(onMade);

  // Their contracts stopped the day their account was closed.
  const formerOf = (period: string) =>
    period
      ? former.filter(({ deletedAt }) => deletedAt && deletedAt >= period).map(employeeOption)
      : [];

  return (
    <CrudModal open title="Générer une fiche de paie" onClose={onClose} dismissible={false}>
      {isError && <EmployeesNotLoaded onRetry={refetch} />}
      <PayslipGenerateForm
        period={clock.today().slice(0, MONTH_LENGTH)}
        employees={active.map(employeeOption)}
        formerOf={formerOf}
        pending={making.isPending}
        notSaved={<NotSaved what="La fiche n’est pas générée." error={making.error} />}
        onSubmit={generate}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
