import { isoDateIn, standingOfContract } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { Text } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useContracts } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { contractDays, contractNotes, salaryLines } from './contract-texts';
import { EntryCard } from './entry-card';
import { CONTRACT_TYPES, nameOf, standingLook } from './labels';

/** An employee reads their contract, and those before it. */
export function MyContracts() {
  const { t } = useTranslation();
  const list = useContracts();
  const today = isoDateIn(useSchoolTimeZone());
  return (
    <SearchableList
      list={list}
      counted={(count) => t('hr.contracts.count', { count })}
      empty={{
        icon: 'document',
        title: t('hr.contracts.none'),
        description: t('hr.own.contract.noneText'),
      }}
      loadError={t('hr.own.contract.notLoaded')}
      renderItem={(contract) => (
        <EntryCard
          title={nameOf(CONTRACT_TYPES, contract.type)}
          status={standingLook(standingOfContract(contract, today))}
          lines={[
            asTitle(contractDays(contract)),
            ...salaryLines(contract, today),
            contract.weeklyHours === null
              ? t('hr.contracts.hoursNotGiven')
              : t('hr.contracts.hours', { count: contract.weeklyHours }),
            // What is left to decide or to write is the direction's.
            ...contractNotes(contract, today).facts,
          ]}
          name={contractDays(contract)}
        />
      )}
    >
      <Text variant="hint" tone="muted">
        {t('hr.own.contract.intro')}
      </Text>
    </SearchableList>
  );
}
