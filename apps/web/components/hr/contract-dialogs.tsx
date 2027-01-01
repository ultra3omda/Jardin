'use client';

import { standingOfContract } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { CrudModal } from '@/components/crud/crud-modal';
import { EmploymentContractForm } from '@/components/crud/employment-contract-form';
import {
  createContract,
  deleteContract,
  HR_KEY,
  updateContract,
  type EmploymentContract,
} from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import {
  contractChanges,
  contractInput,
  contractValues,
  type ContractValues,
} from '@/lib/validation/contract.schemas';

import { EmployeesNotLoaded } from './employees-not-loaded';
import { EndContract } from './end-contract';
import { CONTRACT_TYPES, nameOf } from './labels';
import { SalaryWindow } from './salary-window';
import { useContractSaving } from './use-contract-saving';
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
  if (kind === 'end') return <EndContract contract={contract} onClose={onClose} />;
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

function NewContract({ onClose }: { onClose: () => void }) {
  const t = useTranslations('hr');
  const employees = useEmployees();
  const form = useContractSaving<ContractValues>({
    save: (token, values) => createContract(token, contractInput(values)),
    done: () => t('contracts.created'),
    notDone: t('contracts.notSaved'),
    onClose,
  });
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
  const form = useContractSaving<ContractValues>({
    save: (token, values) => updateContract(token, id, contractChanges(contract, values)),
    done: () => t('contracts.saved'),
    notDone: t('contracts.notSaved'),
    onClose,
  });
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
        isOver={standingOfContract(contract, today) === 'OVER'}
        written={contractValues(contract)}
        submitLabel={tCommon('save')}
        {...form}
      />
    </CrudModal>
  );
}
