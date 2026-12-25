'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ContractDialogs, type ContractQuestion } from './contract-dialogs';
import { standingOf, useContractDays } from './contract-text';
import { EmployeeName } from './employee-name';
import { CONTRACT_STANDINGS, CONTRACT_TONES, CONTRACT_TYPES, nameOf } from './labels';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

export function ContractsSection() {
  const t = useSchoolTexts('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([...HR_KEY, 'contracts'], listContracts);
  const [question, setQuestion] = useState<ContractQuestion | null>(null);
  const create = { label: t('contracts.new'), onClick: () => setQuestion({ kind: 'create' }) };
  const columns = [
    t('employee'),
    tFields('type'),
    t('contracts.baseSalary'),
    t('contracts.dates'),
    tFields('status'),
    tCommon('actions'),
  ];

  return (
    <>
      <SearchableList
        title={t('contracts.title')}
        description={t('contracts.intro')}
        action={<Button onClick={create.onClick}>{create.label}</Button>}
        list={list}
        counted={(count) => t('contracts.count', { count })}
        searchLabel={t('searchEmployee')}
        errorMessage={t('contracts.notLoaded')}
        emptyTitle={t('contracts.none')}
        emptyDescription={t('contracts.noneText')}
        emptyAction={create}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('contracts.title')} columns={columns}>
          {list.items.map((contract) => (
            <ContractRow key={contract.id} contract={contract} onAsk={setQuestion} />
          ))}
        </StaffTable>
      </SearchableList>
      {question && <ContractDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

interface RowProps {
  contract: EmploymentContract;
  onAsk: (question: ContractQuestion) => void;
}

function ContractRow({ contract, onAsk }: RowProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const contractDays = useContractDays();
  const { type, baseSalary, currency, employeeName } = contract;
  const standing = standingOf(contract, useSchoolClock().today());
  const actions = (
    [
      { kind: 'edit', label: tCommon('edit') },
      { kind: 'end', label: t('contracts.end') },
      { kind: 'delete', label: tCommon('delete') },
    ] as const
  ).filter(({ kind }) => kind !== 'end' || standing === 'RUNNING');
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        <EmployeeName of={contract} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">{nameOf(CONTRACT_TYPES, type, t)}</td>
      <td className="whitespace-nowrap px-4 py-3">{money(baseSalary, currency)}</td>
      <td className="px-4 py-3 text-muted-foreground first-letter:uppercase">
        {contractDays(contract)}
      </td>
      <td className="px-4 py-3">
        <StatusPill label={t(CONTRACT_STANDINGS[standing])} tone={CONTRACT_TONES[standing]} />
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {actions.map(({ kind, label }) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              aria-label={tCommon('labelled', { label, value: employeeName })}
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
