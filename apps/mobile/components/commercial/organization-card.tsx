import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, fonts, radius } from '@klasso/ui-mobile';
import type { OrganizationSummary } from '@/lib/api/commercial';
import { listOf } from '@/lib/i18n/punctuation';
import { directionOf, StateChip } from './organization-state';

/** A school in the list of the agent who registered it. */
export function OrganizationCard({ organization }: { organization: OrganizationSummary }) {
  const { t } = useTranslation();
  const { id, name, slug, status, contractsCount } = organization;
  const code = t('common.labelled', { label: t('sales.code'), value: slug });
  const direction = t(`sales.direction.${directionOf(organization)}`);
  const contracts = t('sales.contractCount', { count: contractsCount });
  const detail = { fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] };
  return (
    <Link href={{ pathname: '/(app)/commercial/[id]', params: { id } }} asChild>
      <Pressable
        accessibilityRole="link"
        // Said instead of what the card shows, hence complete.
        accessibilityLabel={listOf([name, t(`sales.states.${status}`), direction, contracts, code])}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 14,
          marginBottom: 10,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Text
            style={{
              flex: 1,
              fontSize: 15,
              fontFamily: fonts.bodySemibold,
              color: colors.ink[900],
            }}
          >
            {name}
          </Text>
          <Text style={detail}>{contracts}</Text>
        </View>
        <StateChip status={status} />
        <View style={{ gap: 2 }}>
          <Text style={detail}>{direction}</Text>
          <Text style={detail}>{code}</Text>
        </View>
      </Pressable>
    </Link>
  );
}
