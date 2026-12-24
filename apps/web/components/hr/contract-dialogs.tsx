'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { ofPerson } from '@/lib/ui/of-person';
import { useToast } from '@/lib/ui/use-toast';
import {
  contractChanges,
  contractInput,
  contractValues,
  type ContractValues,
} from '@/lib/validation/hr.schemas';

import { standingOf } from './contract-text';
import { EmployeesNotLoaded } from './employees-not-loaded';
import { employeeOption, useEmployees } from './use-employees';

/** What the direction is about to do. */
export type ContractQuestion =
  | { kind: 'create' }
  | { kind: 'edit' | 'end' | 'delete'; contract: EmploymentContract };

interface Props {
  question: ContractQuestion;
  onClose: () => void;
}

export function ContractDialogs({ question, onClose }: Props) {
  if (question.kind === 'create') return <NewContract onClose={onClose} />;

  const { kind, contract } = question;
  const { id, employeeName } = contract;
  if (kind === 'edit') return <CorrectContract contract={contract} onClose={onClose} />;
  if (kind === 'end') {
    return (
      <ConfirmedAction
        title={`Clôturer le contrat ${ofPerson(employeeName)} ?`}
        description="Il s’arrête aujourd’hui. Le mois en cours reste payé à partir de ce contrat, les mois suivants ne le seront plus."
        confirmLabel="Clôturer"
        act={(token) => endContract(token, id)}
        outdates={HR_KEY}
        done="Contrat clôturé."
        notDone="Le contrat n’est pas clôturé."
        onDone={onClose}
        onCancel={onClose}
      />
    );
  }
  return (
    <ConfirmedAction
      title={`Supprimer le contrat ${ofPerson(employeeName)} ?`}
      description="À réserver à un contrat saisi par erreur. Pour un départ, utilisez plutôt « Clôturer » : le contrat reste dans la liste."
      confirmLabel="Supprimer"
      destructive
      act={(token) => deleteContract(token, id)}
      outdates={HR_KEY}
      done="Contrat supprimé."
      notDone="Le contrat n’est pas supprimé."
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
    notSaved: <NotSaved what="Le contrat n’est pas enregistré." error={saving.error} />,
    onSubmit: useSendOnce(saving.mutateAsync),
    onCancel: onClose,
  };
}

function NewContract({ onClose }: { onClose: () => void }) {
  const employees = useEmployees();
  const form = useSaving(
    (token, values) => createContract(token, contractInput(values)),
    'Contrat créé.',
    onClose,
  );
  return (
    <CrudModal open title="Nouveau contrat" onClose={onClose} dismissible={false}>
      {employees.isError && <EmployeesNotLoaded onRetry={employees.refetch} />}
      <EmploymentContractForm
        employees={employees.active.map(employeeOption)}
        submitLabel="Créer le contrat"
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
  const { id, userId, employeeName } = contract;
  const today = useSchoolClock().today();
  const form = useSaving(
    (token, values) => updateContract(token, id, contractChanges(contract, values)),
    'Contrat enregistré.',
    onClose,
  );
  return (
    <CrudModal open title="Modifier le contrat" onClose={onClose} dismissible={false}>
      <EmploymentContractForm
        employees={[{ id: userId, label: employeeName }]}
        employeeLocked
        isOver={standingOf(contract, today) === 'OVER'}
        defaultValues={contractValues(contract)}
        submitLabel="Enregistrer"
        {...form}
      />
    </CrudModal>
  );
}
