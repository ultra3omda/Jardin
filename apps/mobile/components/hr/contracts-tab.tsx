import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  HR_KEY,
  deleteContract,
  endContract,
  useContracts,
  type EmploymentContract,
} from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { countOf } from '@/lib/dashboard/figures';
import { formatAmount } from '@/lib/school/money';
import { ContractSheet } from './contract-sheet';
import { EntryCard } from './entry-card';
import { CONTRACT_STANDINGS, CONTRACT_TYPE_LABELS } from './labels';
import { contractDays, hoursText, standingOf, whoseEntry } from './texts';

/** What the direction is about to do. */
type Question =
  | { kind: 'create' }
  | { kind: 'edit' | 'end' | 'delete'; contract: EmploymentContract };

/** The contracts of the teachers and of the rest of the staff. */
export function ContractsTab() {
  const list = useContracts();
  const [question, setQuestion] = useState<Question | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => countOf(count, 'contrat', 'contrats')}
        searchLabel="Rechercher un employé"
        empty={{
          icon: 'document-text-outline',
          title: 'Aucun contrat',
          description: "Une fiche de paie part du contrat de l'employé : commencez par le créer.",
        }}
        loadError="Impossible de charger les contrats."
        renderItem={(contract) => <ContractCard contract={contract} onAsk={setQuestion} />}
      />
      <Fab label="Nouveau contrat" extended onPress={() => setQuestion({ kind: 'create' })} />
      {question ? <Dialogs question={question} onClose={() => setQuestion(null)} /> : null}
    </View>
  );
}

interface ContractCardProps {
  contract: EmploymentContract;
  onAsk: (question: Question) => void;
}

function ContractCard({ contract, onAsk }: ContractCardProps) {
  const { type, baseSalary, currency, weeklyHours, notes } = contract;
  const days = `${CONTRACT_TYPE_LABELS[type]}, ${contractDays(contract)}`;
  const standing = standingOf(contract, isoDateIn(useSchoolTimeZone()));
  return (
    <EntryCard
      title={whoseEntry(contract)}
      status={CONTRACT_STANDINGS[standing]}
      lines={[
        days,
        `Salaire de base : ${formatAmount(Number(baseSalary), currency)}`,
        weeklyHours === null ? null : hoursText(weeklyHours),
        notes && `Notes : ${notes}`,
      ]}
      name={`${contract.employeeName}, ${days}`}
      actions={[
        { label: 'Modifier', onPress: () => onAsk({ kind: 'edit', contract }) },
        ...(standing === 'RUNNING'
          ? [{ label: 'Clôturer', onPress: () => onAsk({ kind: 'end', contract }) }]
          : []),
        {
          label: 'Supprimer',
          isDestructive: true,
          onPress: () => onAsk({ kind: 'delete', contract }),
        },
      ]}
    />
  );
}

function Dialogs({ question, onClose }: { question: Question; onClose: () => void }) {
  if (question.kind === 'create') return <ContractSheet contract={null} onClose={onClose} />;

  const { kind, contract } = question;
  if (kind === 'edit') return <ContractSheet contract={contract} onClose={onClose} />;
  if (kind === 'end') {
    return (
      <ConfirmedAction
        title="Clôturer ce contrat ?"
        message={`${contract.employeeName} : le contrat s'arrête aujourd'hui. Le mois en cours reste payé à partir de ce contrat, les mois suivants ne le seront plus.`}
        confirmLabel="Clôturer"
        act={() => endContract(contract.id)}
        outdates={HR_KEY}
        notDone="Le contrat n'est pas clôturé."
        onClose={onClose}
      />
    );
  }
  return (
    <DeleteDialog
      title="Supprimer ce contrat ?"
      consequence={`${contract.employeeName}, ${CONTRACT_TYPE_LABELS[contract.type]}. À réserver à un contrat saisi par erreur. Pour un départ, utilisez plutôt « Clôturer » : le contrat reste dans la liste.`}
      remove={() => deleteContract(contract.id)}
      refresh={[HR_KEY]}
      onClose={onClose}
    />
  );
}
