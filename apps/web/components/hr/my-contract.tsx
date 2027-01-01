'use client';

import { standingOfContract } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { SearchableList } from '@/components/crud/searchable-list';
import { Td, Tr } from '@/components/ui/data-table';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { ContractNotes } from './contract-notes';
import { useContractDays, useContractNotes, useSalaryTexts } from './contract-text';
import { CONTRACT_TYPES, nameOf } from './labels';
import { StaffTable, type StaffColumn } from './staff-table';
import { SalaryNote } from './salary-note';
import { ContractChip } from './status-chips';

/** « 30 heures ». */
const HOURS = { style: 'unit', unit: 'hour', unitDisplay: 'long' } as const;

/** An employee reads their contract, and those before it. */
export function MyContract() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const list = usePagedList([...HR_KEY, 'contracts', 'mine'], listContracts);
  const columns: StaffColumn[] = [
    tFields('type'),
    { name: t('contracts.baseSalary'), isNumber: true },
    t('contracts.dates'),
    t('contracts.weeklyHours'),
    tFields('status'),
  ];
  return (
    <SearchableList
      title={t('own.contract.title')}
      description={t('own.contract.intro')}
      list={list}
      counted={(count) => t('contracts.count', { count })}
      errorMessage={t('own.contract.notLoaded')}
      emptyTitle={t('contracts.none')}
      emptyDescription={t('own.contract.noneText')}
      skeletonCols={columns.length}
    >
      <StaffTable label={t('own.contract.title')} columns={columns}>
        {list.items.map((contract) => (
          <MyContractRow key={contract.id} contract={contract} />
        ))}
      </StaffTable>
    </SearchableList>
  );
}

function MyContractRow({ contract }: { contract: EmploymentContract }) {
  const t = useTranslations('hr');
  const { number } = useFormats();
  const contractDays = useContractDays();
  const { type, weeklyHours } = contract;
  const { facts } = useContractNotes()(contract);
  const { salary, note } = useSalaryTexts()(contract);
  const standing = standingOfContract(contract, useSchoolClock().today());
  return (
    <Tr>
      <Td className="font-medium text-foreground">
        <span className="whitespace-nowrap">{nameOf(CONTRACT_TYPES, type, t)}</span>
        {/* What is left to decide or to write is the direction's. */}
        <ContractNotes facts={facts} toHandle={[]} />
      </Td>
      <Td isNumber>
        {salary}
        {note && <SalaryNote>{note}</SalaryNote>}
      </Td>
      <Td className="tabular-nums text-muted-foreground first-letter:capitalize">
        {contractDays(contract)}
      </Td>
      <Td className="tabular-nums">
        {weeklyHours === null ? t('contracts.hoursUnknown') : number(weeklyHours, HOURS)}
      </Td>
      <Td>
        <ContractChip standing={standing} />
      </Td>
    </Tr>
  );
}
