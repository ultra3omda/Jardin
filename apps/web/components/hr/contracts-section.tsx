'use client';

import { standingOfContract } from '@ecole-saas/shared';
import { Banknote, CalendarX2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { Td, Tr, UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
import { HR_KEY, listContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ContractDialogs, type ContractQuestion } from './contract-dialogs';
import { ContractNotes } from './contract-notes';
import { useContractDays, useContractNotes, useSalaryTexts } from './contract-text';
import { ContractsDue } from './contracts-due';
import { EmployeeName } from './employee-name';
import { CONTRACT_TYPES, nameOf } from './labels';
import { Remark } from './remark';
import { SalaryNote } from './salary-note';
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
    { name: tFields('type'), className: WIDE_ONLY },
    { name: t('contracts.baseSalary'), isNumber: true, className: WIDE_ONLY },
    { name: t('contracts.dates'), className: WIDE_ONLY },
    tFields('status'),
    { name: tCommon('actions'), isActions: true },
  ];

  return (
    <div className="space-y-6">
      <ContractsDue />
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
    </div>
  );
}

interface RowProps {
  contract: EmploymentContract;
  onAsk: (question: ContractQuestion) => void;
}

function ContractRow({ contract, onAsk }: RowProps) {
  const t = useTranslations('hr');
  const { list } = useFormats();
  const contractDays = useContractDays();
  const { type, employeeName } = contract;
  const notes = useContractNotes()(contract);
  const { salary, note } = useSalaryTexts()(contract);
  const standing = standingOfContract(contract, useSchoolClock().today());
  return (
    <Tr>
      <Td className="py-2 font-medium text-foreground">
        <EmployeeName of={contract} />
        <UnderName>{list([nameOf(CONTRACT_TYPES, type, t), contractDays(contract)])}</UnderName>
        <UnderName>{note ? list([salary, note]) : salary}</UnderName>
        <ContractNotes {...notes} />
        <Remark text={contract.notes} />
      </Td>
      <Td className={WIDE_ONLY}>{nameOf(CONTRACT_TYPES, type, t)}</Td>
      <Td isNumber className={WIDE_ONLY}>
        {salary}
        {note && <SalaryNote>{note}</SalaryNote>}
      </Td>
      <Td className={cn(WIDE_ONLY, 'tabular-nums text-muted-foreground first-letter:capitalize')}>
        {contractDays(contract)}
      </Td>
      <Td>
        <ContractChip standing={standing} />
      </Td>
      <Td className="py-1.5">
        <EditMenu
          name={employeeName}
          onEdit={() => onAsk({ kind: 'edit', contract })}
          others={[
            {
              label: t('contracts.changeSalary'),
              icon: Banknote,
              onSelect: () => onAsk({ kind: 'salary', contract }),
            },
            standing === 'RUNNING' && {
              label: t('contracts.end'),
              icon: CalendarX2,
              onSelect: () => onAsk({ kind: 'end', contract }),
            },
          ]}
          onDelete={() => onAsk({ kind: 'delete', contract })}
        />
      </Td>
    </Tr>
  );
}
