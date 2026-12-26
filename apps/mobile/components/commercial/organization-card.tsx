import { RADIUS_PX } from '@ecole-saas/shared';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Icon, Tap, Text, semantic } from '@klasso/ui-mobile';
import type { OrganizationSummary } from '@/lib/api/commercial';
import { listOf } from '@/lib/i18n/punctuation';
import { DirectionChip, directionOf, StateChip } from './organization-state';

const CARD: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  padding: 16,
  // The card keeps its distance from the next one by itself (MASTER.md § 6).
  marginBottom: 16,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.card,
};

/**
 * A school in the list of the agent who registered it: where it stands, in a word, then with
 * whom. The whole card answers to the finger and opens the school; the link gives its press to
 * the element it holds, whose style stays an object, which the link merges with its own.
 */
export function OrganizationCard({ organization }: { organization: OrganizationSummary }) {
  const { t } = useTranslation();
  const { id, name, slug, status, contractsCount } = organization;
  const code = t('common.labelled', { label: t('sales.code'), value: slug });
  const direction = t(`sales.direction.${directionOf(organization)}`);
  const contracts = t('sales.contractCount', { count: contractsCount });
  return (
    <Link href={{ pathname: '/(app)/commercial/[id]', params: { id } }} asChild>
      <Tap
        accessibilityRole="link"
        // Said instead of what the card shows, hence complete.
        accessibilityLabel={listOf([name, t(`sales.states.${status}`), direction, contracts, code])}
        style={CARD}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Text variant="cardTitle">{name}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <StateChip status={status} />
            <DirectionChip organization={organization} />
          </View>
          <View>
            <Text variant="hint" tone="muted">
              {code}
            </Text>
            <Text variant="hint" tone="muted">
              {contracts}
            </Text>
          </View>
        </View>
        <Icon name="forward" tone="muted" />
      </Tap>
    </Link>
  );
}
