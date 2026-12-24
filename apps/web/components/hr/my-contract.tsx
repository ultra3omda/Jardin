'use client';

import { useTranslations } from 'next-intl';

import { SearchableList } from '@/components/crud/searchable-list';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { standingOf, useContractDays } from './contract-text';
import { CONTRACT_STANDINGS, CONTRACT_TONES, CONTRACT_TYPES, nameOf } from './labels';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

/** « 30 heures ». */
const HOURS = { style: 'unit', unit: 'hour', unitDisplay: 'long' } as const;

/** An employee reads their contract, and those before it. */
export function MyContract() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const list = usePagedList([...HR_KEY, 'contracts', 'mine'], listContracts);
  const columns = [
    tFields('type'),
    t('contracts.baseSalary'),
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
  const { money, number } = useFormats();
  const contractDays = useContractDays();
  const { type, baseSalary, currency, weeklyHours } = contract;
  const standing = standingOf(contract, useSchoolClock().today());
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{nameOf(CONTRACT_TYPES, type, t)}</td>
      <td className="whitespace-nowrap px-4 py-3">{money(baseSalary, currency)}</td>
      <td className="px-4 py-3 text-muted-foreground first-letter:uppercase">
        {contractDays(contract)}
      </td>
      <td className="px-4 py-3">
        {weeklyHours === null ? t('contracts.hoursUnknown') : number(weeklyHours, HOURS)}
      </td>
      <td className="px-4 py-3">
        <StatusPill label={t(CONTRACT_STANDINGS[standing])} tone={CONTRACT_TONES[standing]} />
      </td>
    </tr>
  );
}
