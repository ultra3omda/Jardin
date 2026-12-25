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
import type { LeaveValues } from '@/lib/validation/hr.schemas';

import { EmployeesNotLoaded } from './employees-not-loaded';
import { LeaveBalanceLine } from './leave-balance';
import { employeeOption, useEmployees } from './use-employees';

interface Props extends Pick<LeaveRequestFormProps, 'employees'> {
  /** Says that the employees could not be loaded. */
  notLoaded?: ReactNode;
  onClose: () => void;
}

/** An employee asks for days off. */
export function RequestLeave({ employees, notLoaded, onClose }: Props) {
  const t = useTranslations('hr.leave');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const sending = useMutation({
    mutationFn: ({ userId, reason, ...leave }: LeaveValues) =>
      requestLeave(requireToken(token), {
        ...leave,
        userId: userId || undefined,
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
        balanceOf={(leave) => <LeaveBalanceLine {...leave} />}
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
      notLoaded={isError && <EmployeesNotLoaded onRetry={refetch} />}
      onClose={onClose}
    />
  );
}
