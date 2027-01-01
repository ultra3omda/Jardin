'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { CrudModal } from '@/components/crud/crud-modal';
import { EmploymentContractForm } from '@/components/crud/employment-contract-form';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import {
  createContract,
  deleteContract,
  endContract,
  HR_KEY,
  updateContract,
  type EmploymentContract,
} from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import {
  contractChanges,
  contractInput,
  contractValues,
  type ContractValues,
} from '@/lib/validation/hr.schemas';

import { standingOf } from './contract-text';
import { EmployeesNotLoaded } from './employees-not-loaded';
import { CONTRACT_TYPES, nameOf } from './labels';
import { SalaryWindow } from './salary-window';
import { employeeOption, useEmployees } from './use-employees';

/** What the direction is about to do. */
export type ContractQuestion =
  | { kind: 'create' }
  | { kind: 'edit' | 'salary' | 'end' | 'delete'; contract: EmploymentContract };

interface Props {
  question: ContractQuestion;
  onClose: () => void;
}

export function ContractDialogs({ question, onClose }: Props) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  if (question.kind === 'create') return <NewContract onClose={onClose} />;

  const { kind, contract } = question;
  const { id, employeeName: name } = contract;
  if (kind === 'edit') return <CorrectContract contract={contract} onClose={onClose} />;
  if (kind === 'salary') return <SalaryWindow contract={contract} onClose={onClose} />;
  if (kind === 'end') {
    return (
      <ConfirmedAction
        title={t('contracts.endQuestion')}
        description={t('contracts.endText', { name })}
        confirmLabel={t('contracts.end')}
        act={(token) => endContract(token, id)}
        outdates={HR_KEY}
        done={t('contracts.ended')}
        notDone={t('contracts.notEnded')}
        onDone={onClose}
        onCancel={onClose}
      />
    );
  }
  return (
    <ConfirmedAction
      title={t('contracts.deleteQuestion')}
      description={t('contracts.deleteText', {
        name,
        type: nameOf(CONTRACT_TYPES, contract.type, t),
      })}
      confirmLabel={tCommon('delete')}
      destructive
      act={(token) => deleteContract(token, id)}
      outdates={HR_KEY}
      done={t('contracts.deleted')}
      notDone={t('contracts.notDeleted')}
      onDone={onClose}
      onCancel={onClose}
    />
  );
}

function useSaving(
  save: (token: string, values: ContractValues) => Promise<unknown>,
  done: string,
  onClose: () => void,
) {
  const t = useTranslations('hr');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const saving = useMutation({
    mutationFn: (values: ContractValues) => save(requireToken(token), values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success(done);
      onClose();
    },
  });
  return {
    pending: saving.isPending,
    notSaved: <NotSaved what={t('contracts.notSaved')} error={saving.error} />,
    onSubmit: useSendOnce(saving.mutateAsync),
    onCancel: onClose,
  };
}

function NewContract({ onClose }: { onClose: () => void }) {
  const t = useTranslations('hr');
  const employees = useEmployees();
  const form = useSaving(
    (token, values) => createContract(token, contractInput(values)),
    t('contracts.created'),
    onClose,
  );
  return (
    <CrudModal
      open
      title={t('contracts.new')}
      onClose={onClose}
      dismissible={false}
      isBusy={form.pending}
    >
      {employees.isError && <EmployeesNotLoaded onRetry={employees.refetch} />}
      <EmploymentContractForm
        employees={employees.active.map(employeeOption)}
        submitLabel={t('contracts.create')}
        {...form}
      />
    </CrudModal>
  );
}

function CorrectContract({
  contract,
  onClose,
}: {
  contract: EmploymentContract;
  onClose: () => void;
}) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { id, userId, employeeName } = contract;
  const today = useSchoolClock().today();
  const form = useSaving(
    (token, values) => updateContract(token, id, contractChanges(contract, values)),
    t('contracts.saved'),
    onClose,
  );
  return (
    <CrudModal
      open
      title={t('contracts.edit')}
      onClose={onClose}
      dismissible={false}
      isBusy={form.pending}
    >
      <EmploymentContractForm
        employees={[{ id: userId, label: employeeName }]}
        employeeLocked
        isOver={standingOf(contract, today) === 'OVER'}
        defaultValues={contractValues(contract)}
        submitLabel={tCommon('save')}
        {...form}
      />
    </CrudModal>
  );
}
