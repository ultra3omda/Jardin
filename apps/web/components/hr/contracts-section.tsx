'use client';

import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { formatMoney } from '@/lib/ui/format-money';
import { ofPerson } from '@/lib/ui/of-person';
import { countOf } from '@/lib/ui/count-of';

import { ContractDialogs, type ContractQuestion } from './contract-dialogs';
import { contractDays, standingOf } from './contract-text';
import { EmployeeName } from './employee-name';
import { CONTRACT_STANDINGS, CONTRACT_TYPE_LABELS } from './labels';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Employé', 'Type', 'Salaire de base', 'Période', 'Statut', 'Actions'];

export function ContractsSection() {
  const list = usePagedList([...HR_KEY, 'contracts'], listContracts);
  const [question, setQuestion] = useState<ContractQuestion | null>(null);
  const teachers = useSchoolTerms().teachers.toLowerCase();
  const create = { label: 'Nouveau contrat', onClick: () => setQuestion({ kind: 'create' }) };

  return (
    <>
      <SearchableList
        title="Contrats"
        description={`Contrats de travail des ${teachers} et du personnel.`}
        action={<Button onClick={create.onClick}>{create.label}</Button>}
        list={list}
        counted={(count) => countOf(count, 'contrat', 'contrats')}
        searchLabel="Rechercher un employé"
        errorMessage="Impossible de charger les contrats."
        emptyTitle="Aucun contrat"
        emptyDescription="Une fiche de paie part du contrat de l’employé : commencez par le créer."
        emptyAction={create}
        skeletonCols={COLUMNS.length}
      >
        <StaffTable label="Contrats" columns={COLUMNS}>
          {list.items.map((contract) => (
            <ContractRow key={contract.id} contract={contract} onAsk={setQuestion} />
          ))}
        </StaffTable>
      </SearchableList>
      {question && <ContractDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

const ACTIONS = [
  { kind: 'edit', label: 'Modifier' },
  { kind: 'end', label: 'Clôturer' },
  { kind: 'delete', label: 'Supprimer' },
] as const;

interface RowProps {
  contract: EmploymentContract;
  onAsk: (question: ContractQuestion) => void;
}

function ContractRow({ contract, onAsk }: RowProps) {
  const { type, baseSalary, currency, employeeName } = contract;
  const standing = standingOf(contract, useSchoolClock().today());
  const actions = ACTIONS.filter(({ kind }) => kind !== 'end' || standing === 'RUNNING');
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        <EmployeeName of={contract} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">{CONTRACT_TYPE_LABELS[type]}</td>
      <td className="whitespace-nowrap px-4 py-3">{formatMoney(baseSalary, currency)}</td>
      <td className="px-4 py-3 text-muted-foreground">{contractDays(contract)}</td>
      <td className="px-4 py-3">
        <StatusPill {...CONTRACT_STANDINGS[standing]} />
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {actions.map(({ kind, label }) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              aria-label={`${label} le contrat ${ofPerson(employeeName)}`}
              onClick={() => onAsk({ kind, contract })}
            >
              {label}
            </Button>
          ))}
        </div>
      </td>
    </tr>
  );
}
