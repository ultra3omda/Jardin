import { isoDateIn, standingOfContract } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab, Text } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import { HR_KEY, deleteContract, useContracts, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { ContractSheet } from './contract-sheet';
import { contractDays, contractNotes, salaryLines } from './contract-texts';
import { EndContractSheet } from './end-contract-sheet';
import { EntryCard } from './entry-card';
import { CONTRACT_TYPES, nameOf, standingLook } from './labels';
import { Remark } from './remark';
import { SalarySheet } from './salary-sheet';
import { whoseEntry } from './texts';

/** What the direction is about to do. */
type Question =
  | { kind: 'create' }
  | { kind: 'edit' | 'salary' | 'end' | 'delete'; contract: EmploymentContract };

/** The contracts of the teachers and of the rest of the staff. */
export function ContractsTab() {
  const { t } = useTranslation();
  const list = useContracts();
  const [question, setQuestion] = useState<Question | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('hr.contracts.count', { count })}
        searchLabel={t('hr.searchEmployee')}
        empty={{
          icon: 'document',
          title: t('hr.contracts.none'),
          description: t('hr.contracts.noneText'),
        }}
        loadError={t('hr.contracts.notLoaded')}
        renderItem={(contract) => <ContractCard contract={contract} onAsk={setQuestion} />}
      />
      <Fab label={t('hr.contracts.new')} extended onPress={() => setQuestion({ kind: 'create' })} />
      {question ? <Dialogs question={question} onClose={() => setQuestion(null)} /> : null}
    </View>
  );
}

interface ContractCardProps {
  contract: EmploymentContract;
  onAsk: (question: Question) => void;
}

function ContractCard({ contract, onAsk }: ContractCardProps) {
  const { t } = useTranslation();
  const { type, weeklyHours, notes } = contract;
  const which = [nameOf(CONTRACT_TYPES, type), contractDays(contract)];
  const today = isoDateIn(useSchoolTimeZone());
  const standing = standingOfContract(contract, today);
  const { facts, toHandle } = contractNotes(contract, today);
  return (
    <EntryCard
      title={whoseEntry(contract)}
      status={standingLook(standing)}
      lines={[
        listOf(which),
        ...salaryLines(contract, today),
        weeklyHours === null ? null : t('hr.contracts.hours', { count: weeklyHours }),
        ...facts,
      ]}
      name={listOf([contract.employeeName, ...which])}
      actions={[
        { label: t('common.edit'), onPress: () => onAsk({ kind: 'edit', contract }) },
        {
          label: t('hr.contracts.changeSalary'),
          onPress: () => onAsk({ kind: 'salary', contract }),
        },
        ...(standing === 'RUNNING'
          ? [{ label: t('hr.contracts.end'), onPress: () => onAsk({ kind: 'end', contract }) }]
          : []),
        {
          label: t('common.delete'),
          isDestructive: true,
          onPress: () => onAsk({ kind: 'delete', contract }),
        },
      ]}
    >
      {toHandle.map((text) => (
        <Text key={text} variant="hint" tone="caution">
          {text}
        </Text>
      ))}
      <Remark label={t('fields.notes')} text={notes} />
    </EntryCard>
  );
}

function Dialogs({ question, onClose }: { question: Question; onClose: () => void }) {
  const { t } = useTranslation();
  if (question.kind === 'create') return <ContractSheet contract={null} onClose={onClose} />;

  const { kind, contract } = question;
  const { id, employeeName: name, type } = contract;
  if (kind === 'edit') return <ContractSheet contract={contract} onClose={onClose} />;
  if (kind === 'salary') return <SalarySheet contract={contract} onClose={onClose} />;
  if (kind === 'end') return <EndContractSheet contract={contract} onClose={onClose} />;
  return (
    <DeleteDialog
      title={t('hr.contracts.deleteQuestion')}
      consequence={t('hr.contracts.deleteText', { name, type: nameOf(CONTRACT_TYPES, type) })}
      remove={() => deleteContract(id)}
      refresh={[HR_KEY]}
      onClose={onClose}
    />
  );
}
