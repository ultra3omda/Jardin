import { useTranslation } from 'react-i18next';
import { View, type TextStyle } from 'react-native';

import { Button, Card, StatusChip, Text } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { useOpenScreen } from '@/lib/open-screen';
import { formatAmount } from '@/lib/school/money';
import { SectionTitle } from './section-title';

/** An amount is a figure: in Public Sans, in ink, whatever is late (MASTER.md § 5). */
const AMOUNT: TextStyle = { fontSize: 24, lineHeight: 32 };

/**
 * What a parent has to do: what the family still owes. It comes after the news of the child, and
 * takes no room when nothing is owed. Late is « needs an action », to come is « planned ».
 */
export function ToPay({ overview }: { overview: DashboardOverview }) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const { pendingPayments, amountDue, overduePayments } = overview;
  if (!pendingPayments || amountDue === null) return null;
  const toSettle = t('home.toPay.invoices', { count: pendingPayments });
  return (
    <>
      <SectionTitle>{t('home.toDo.title')}</SectionTitle>
      <Card style={{ gap: 12 }}>
        {overduePayments ? (
          <StatusChip
            domain="invoice"
            value="OVERDUE"
            label={t('home.toPay.late', { count: overduePayments })}
          />
        ) : (
          <StatusChip domain="invoice" value="PENDING" label={toSettle} />
        )}
        <View>
          <Text variant="hint" tone="muted">
            {t('home.toPay.left')}
          </Text>
          <Text variant="section" style={AMOUNT}>
            {formatAmount(amountDue)}
          </Text>
          {overduePayments ? (
            <Text variant="hint" tone="muted">
              {toSettle}
            </Text>
          ) : null}
        </View>
        <Button
          label={t('home.toPay.view')}
          variant={overduePayments ? 'primary' : 'secondary'}
          onPress={() => openScreen('/(app)/parent/payments')}
        />
      </Card>
    </>
  );
}
