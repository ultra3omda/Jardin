import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, colors, fonts } from '@klasso/ui-mobile';
import type { OrganizationSummary } from '@/lib/api/commercial';
import { directionOf } from './organization-state';
import { SignedContract } from './signed-contract';

/** What is known of a school that an agent has registered. */
export function OrganizationDetails({ organization }: { organization: OrganizationSummary }) {
  const { t } = useTranslation();
  const { id, name, slug, type, status, contractsCount } = organization;
  return (
    <View style={{ gap: 16 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 22, fontFamily: fonts.displayBold, color: colors.ink[900] }}
      >
        {name}
      </Text>
      <Card>
        <Row label={t('sales.status')} value={t(`sales.states.${status}`)} />
        <Row label={t('sales.code')} value={slug} />
        <Row label={t('fields.type')} value={t(`profile.schoolTypes.${type}`)} />
        <Row
          label={t('sales.direction.title')}
          value={t(`sales.direction.${directionOf(organization)}`)}
        />
        <Row label={t('sales.contracts')} value={String(contractsCount)} />
      </Card>
      {contractsCount > 0 ? <SignedContract organizationId={id} /> : null}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 16,
        paddingVertical: 8,
      }}
    >
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] }}>{label}</Text>
      <Text
        style={{
          flexShrink: 1,
          fontSize: 13,
          fontFamily: fonts.bodySemibold,
          color: colors.ink[900],
        }}
      >
        {value}
      </Text>
    </View>
  );
}
