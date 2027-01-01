'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { CrudModal } from '@/components/crud/crud-modal';
import { LeaveRequestForm, type LeaveRequestFormProps } from '@/components/crud/leave-request-form';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { HR_KEY, requestLeave } from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { ONESELF, type LeaveValues } from '@/lib/validation/hr.schemas';

import { EmployeesNotLoaded } from './employees-not-loaded';
import { LeaveBalanceLine } from './leave-balance';
import { employeeOption, useEmployees } from './use-employees';

interface Props extends Pick<LeaveRequestFormProps, 'employees' | 'employeesMissing'> {
  /** Says that the employees could not be loaded. */
  notLoaded?: ReactNode;
  onClose: () => void;
}

/** The API takes a leave without a name for that of the person who sends it. */
const idOf = (chosen: string): string | undefined =>
  chosen === ONESELF || chosen === '' ? undefined : chosen;

/** An employee asks for days off. */
export function RequestLeave({ employees, employeesMissing, notLoaded, onClose }: Props) {
  const t = useTranslations('hr.leave');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const sending = useMutation({
    mutationFn: ({ userId, reason, ...leave }: LeaveValues) =>
      requestLeave(requireToken(token), {
        ...leave,
        userId: idOf(userId),
        reason: reason || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success(t('sent'));
      onClose();
    },
  });
  const send = useSendOnce(sending.mutateAsync);

  return (
    <CrudModal
      open
      title={t('ask')}
      onClose={onClose}
      dismissible={false}
      isBusy={sending.isPending}
    >
      {notLoaded}
      <LeaveRequestForm
        employees={employees}
        employeesMissing={employeesMissing}
        balanceOf={({ userId, startDate }) => (
          <LeaveBalanceLine userId={idOf(userId)} startDate={startDate} />
        )}
        submitLabel={t('send')}
        pending={sending.isPending}
        notSaved={<NotSaved what={t('notSent')} error={sending.error} />}
        onSubmit={send}
        onCancel={onClose}
      />
    </CrudModal>
  );
}

/** The direction asks for itself, or writes the request of somebody who told them. */
export function RequestLeaveForStaff({ onClose }: { onClose: () => void }) {
  const { active, isError, refetch } = useEmployees();
  return (
    <RequestLeave
      employees={active.map(employeeOption)}
      employeesMissing={isError}
      notLoaded={isError && <EmployeesNotLoaded onRetry={refetch} />}
      onClose={onClose}
    />
  );
}
