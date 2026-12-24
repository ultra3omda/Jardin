import { isoDateIn } from '@ecole-saas/shared';
import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useContracts } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { countOf } from '@/lib/dashboard/figures';
import { formatAmount } from '@/lib/school/money';
import { EntryCard } from './entry-card';
import { CONTRACT_STANDINGS, CONTRACT_TYPE_LABELS } from './labels';
import { capitalized, contractDays, hoursText, standingOf } from './texts';

/** An employee reads their contract, and those before it. */
export function MyContracts() {
  const list = useContracts();
  const today = isoDateIn(useSchoolTimeZone());
  return (
    <SearchableList
      list={list}
      counted={(count) => countOf(count, 'contrat', 'contrats')}
      empty={{
        icon: 'document-text-outline',
        title: 'Aucun contrat',
        description: "La direction n'a pas encore enregistré votre contrat.",
      }}
      loadError="Impossible de charger votre contrat."
      renderItem={(contract) => (
        <EntryCard
          title={CONTRACT_TYPE_LABELS[contract.type]}
          status={CONTRACT_STANDINGS[standingOf(contract, today)]}
          lines={[
            capitalized(contractDays(contract)),
            `Salaire de base : ${formatAmount(Number(contract.baseSalary), contract.currency)}`,
            contract.weeklyHours === null
              ? 'Heures par semaine : non précisé'
              : hoursText(contract.weeklyHours),
          ]}
          name={contractDays(contract)}
        />
      )}
    >
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
        Tel que la direction l&apos;a enregistré. Signalez-lui toute erreur.
      </Text>
    </SearchableList>
  );
}
