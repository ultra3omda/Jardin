import { Pressable, Text } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { countOf } from '@/lib/dashboard/figures';
import { openScreen } from '@/lib/open-screen';
import { formatAmount } from '@/lib/school/money';
import { SectionTitle } from './section-title';

const URGENT = '#d97706';

/** What a family still owes. Nothing when it owes nothing. */
export function ToPay({ overview }: { overview: DashboardOverview }) {
  const { pendingPayments, amountDue, overduePayments } = overview;
  if (!pendingPayments || amountDue === null) return null;
  const late = overduePayments ? `, dont ${overduePayments} en retard` : '';
  return (
    <>
      <SectionTitle>À traiter</SectionTitle>
      <Card accent={URGENT}>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>Reste à payer</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: URGENT, marginTop: 2 }}>
          {formatAmount(amountDue)}
        </Text>
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 2 }}>
          {`${countOf(pendingPayments, 'facture', 'factures')}${late}`}
        </Text>
        <Pressable
          onPress={() => openScreen('/(app)/parent/payments')}
          accessibilityRole="link"
          hitSlop={8}
          style={{ alignSelf: 'flex-start', paddingTop: 8 }}
        >
          <Text style={{ fontSize: 13, color: colors.ambre[700], fontWeight: '600' }}>
            Voir les factures
          </Text>
        </Pressable>
      </Card>
    </>
  );
}
