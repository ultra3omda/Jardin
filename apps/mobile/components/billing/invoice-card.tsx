import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, StatusChip, Text } from '@klasso/ui-mobile';
import type { Invoice } from '@/lib/api/billing';
import { formatDay } from '@/lib/api/school-day';
import { detailsOf, headingOf } from '@/lib/billing/invoice-words';
import { formatAmount } from '@/lib/school/money';

interface InvoiceCardProps {
  invoice: Invoice;
  /** What was paid of the invoice, or what can be done with it. */
  children?: ReactNode;
}

/**
 * An invoice in a list: for whom it is, what is left to pay, until when. Its amount is a figure in
 * ink, late or not: the chip says where it stands.
 */
export function InvoiceCard({ invoice, children }: InvoiceCardProps) {
  const { t } = useTranslation();
  const { amount, paidAmount, balance, currency, dueDate } = invoice;
  const isLeftToPay = balance > 0;
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text variant="cardTitle" accessibilityRole="header" style={{ flex: 1 }}>
          {headingOf(invoice)}
        </Text>
        <States invoice={invoice} />
      </View>
      <Text variant="hint" tone="muted">
        {detailsOf(invoice)}
      </Text>
      <Text variant="cardTitle" style={{ marginTop: 8 }}>
        {isLeftToPay
          ? t('common.labelled', {
              label: t('payments.left'),
              value: formatAmount(balance, currency),
            })
          : formatAmount(amount, currency)}
      </Text>
      {isLeftToPay && paidAmount > 0 ? (
        <Text variant="hint" tone="muted">
          {t('payments.paidOf', {
            paid: formatAmount(paidAmount, currency),
            amount: formatAmount(amount, currency),
          })}
        </Text>
      ) : null}
      <Text variant="hint" tone="muted">
        {t('payments.due', { day: formatDay(dueDate) })}
      </Text>
      {children}
    </Card>
  );
}

/** Where it stands. One that is late and paid in part says both: they call for different words. */
function States({ invoice: { status, isOverdue } }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const said = isOverdue && status === 'PENDING' ? [] : [status];
  const states = isOverdue ? ([...said, 'OVERDUE'] as const) : said;
  return (
    <View style={{ gap: 4 }}>
      {states.map((state) => (
        <StatusChip
          key={state}
          domain="invoice"
          value={state}
          label={t(`payments.status.${state}`)}
          style={{ alignSelf: 'flex-end' }}
        />
      ))}
    </View>
  );
}
