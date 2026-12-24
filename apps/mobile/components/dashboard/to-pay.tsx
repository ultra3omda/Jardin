import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { useOpenScreen } from '@/lib/open-screen';
import { formatAmount } from '@/lib/school/money';
import { SectionTitle } from './section-title';

/** What a family still owes. Nothing when it owes nothing. */
export function ToPay({ overview }: { overview: DashboardOverview }) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const { pendingPayments, amountDue, overduePayments } = overview;
  if (!pendingPayments || amountDue === null) return null;
  return (
    <>
      <SectionTitle>{t('home.toPay.title')}</SectionTitle>
      <Card accent={colors.gold[600]}>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{t('home.toPay.left')}</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.warning, marginTop: 2 }}>
          {formatAmount(amountDue)}
        </Text>
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 2 }}>
          {t('home.toPay.invoices', { count: pendingPayments })}
        </Text>
        {overduePayments ? (
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger, marginTop: 2 }}>
            {t('home.toPay.late', { count: overduePayments })}
          </Text>
        ) : null}
        <Pressable
          onPress={() => openScreen('/(app)/parent/payments')}
          accessibilityRole="button"
          hitSlop={8}
          style={{ alignSelf: 'flex-start', paddingTop: 8 }}
        >
          <Text style={{ fontSize: 13, color: colors.ambre[700], fontWeight: '600' }}>
            {t('home.toPay.view')}
          </Text>
        </Pressable>
      </Card>
    </>
  );
}
