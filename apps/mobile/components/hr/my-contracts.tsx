import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useContracts } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { EntryCard } from './entry-card';
import { CONTRACT_COLORS, CONTRACT_STANDINGS, CONTRACT_TYPES, lookOf, nameOf } from './labels';
import { contractDays, labelledAmount, standingOf } from './texts';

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
        icon: 'document-text-outline',
        title: t('hr.contracts.none'),
        description: t('hr.own.contract.noneText'),
      }}
      loadError={t('hr.own.contract.notLoaded')}
      renderItem={(contract) => (
        <EntryCard
          title={nameOf(CONTRACT_TYPES, contract.type)}
          status={lookOf(CONTRACT_STANDINGS, CONTRACT_COLORS, standingOf(contract, today))}
          lines={[
            asTitle(contractDays(contract)),
            labelledAmount(t('hr.contracts.baseSalary'), contract.baseSalary, contract.currency),
            contract.weeklyHours === null
              ? t('hr.contracts.hoursNotGiven')
              : t('hr.contracts.hours', { count: contract.weeklyHours }),
          ]}
          name={contractDays(contract)}
        />
      )}
    >
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
        {t('hr.own.contract.intro')}
      </Text>
    </SearchableList>
  );
}
