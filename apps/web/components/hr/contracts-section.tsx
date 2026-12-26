'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { Td, Tr } from '@/components/ui/data-table';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ContractDialogs, type ContractQuestion } from './contract-dialogs';
import { standingOf, useContractDays } from './contract-text';
import { EmployeeName } from './employee-name';
import { CONTRACT_TYPES, nameOf } from './labels';
import { StaffTable, type StaffColumn } from './staff-table';
import { ContractChip } from './status-chips';

export function ContractsSection() {
  const t = useSchoolTexts('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([...HR_KEY, 'contracts'], listContracts);
  const [question, setQuestion] = useState<ContractQuestion | null>(null);
  const create = { label: t('contracts.new'), onClick: () => setQuestion({ kind: 'create' }) };
  const columns: StaffColumn[] = [
    t('employee'),
    tFields('type'),
    { name: t('contracts.baseSalary'), isNumber: true },
    t('contracts.dates'),
    tFields('status'),
    { name: tCommon('actions'), isActions: true },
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
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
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
    <Tr>
      <Td className="whitespace-nowrap font-medium text-foreground">
        <EmployeeName of={contract} />
      </Td>
      <Td>{nameOf(CONTRACT_TYPES, type, t)}</Td>
      <Td isNumber>{money(baseSalary, currency)}</Td>
      <Td className="tabular-nums text-muted-foreground first-letter:capitalize">
        {contractDays(contract)}
      </Td>
      <Td>
        <ContractChip standing={standing} />
      </Td>
      <Td className="py-1.5">
        <div className="flex justify-end gap-2">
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
      </Td>
    </Tr>
  );
}
