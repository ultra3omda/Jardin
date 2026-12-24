'use client';

import { SearchableList } from '@/components/crud/searchable-list';
import { HR_KEY, listContracts } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { formatMoney } from '@/lib/ui/format-money';
import { countOf } from '@/lib/ui/count-of';

import { contractDays, standingOf } from './contract-text';
import { CONTRACT_STANDINGS, CONTRACT_TYPE_LABELS } from './labels';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Type', 'Salaire de base', 'Période', 'Heures par semaine', 'Statut'];

/** An employee reads their contract, and those before it. */
export function MyContract() {
  const list = usePagedList([...HR_KEY, 'contracts', 'mine'], listContracts);
  const today = useSchoolClock().today();
  return (
    <SearchableList
      title="Mon contrat"
      description="Tel que la direction l’a enregistré. Signalez-lui toute erreur."
      list={list}
      counted={(count) => countOf(count, 'contrat', 'contrats')}
      errorMessage="Impossible de charger votre contrat."
      emptyTitle="Aucun contrat"
      emptyDescription="La direction n’a pas encore enregistré votre contrat."
      skeletonCols={COLUMNS.length}
    >
      <StaffTable label="Mon contrat" columns={COLUMNS}>
        {list.items.map((contract) => (
          <tr key={contract.id} className="border-b last:border-0 hover:bg-slate-50">
            <td className="px-4 py-3 font-medium">{CONTRACT_TYPE_LABELS[contract.type]}</td>
            <td className="whitespace-nowrap px-4 py-3">
              {formatMoney(contract.baseSalary, contract.currency)}
            </td>
            <td className="px-4 py-3 text-muted-foreground">{contractDays(contract)}</td>
            <td className="px-4 py-3">
              {contract.weeklyHours === null ? 'Non précisé' : `${contract.weeklyHours} h`}
            </td>
            <td className="px-4 py-3">
              <StatusPill {...CONTRACT_STANDINGS[standingOf(contract, today)]} />
            </td>
          </tr>
        ))}
      </StaffTable>
    </SearchableList>
  );
}
