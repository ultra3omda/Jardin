import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { Invoice, InvoiceStatus } from '@/lib/api/billing';
import { formatDay } from '@/lib/api/school-day';
import { detailsOf, headingOf } from '@/lib/billing/invoice-words';
import { formatAmount } from '@/lib/school/money';

const COLOR_OF: Record<InvoiceStatus | 'OVERDUE', string> = {
  PENDING: colors.warning,
  PARTIAL: colors.status.info500,
  PAID: colors.success,
  OVERDUE: colors.danger,
  CANCELLED: colors.ink[500],
};

interface InvoiceCardProps {
  invoice: Invoice;
  /** What was paid of the invoice, or what can be done with it. */
  children?: ReactNode;
}

/** An invoice in a list: for whom it is, what is left to pay, until when. */
export function InvoiceCard({ invoice, children }: InvoiceCardProps) {
  const { t } = useTranslation();
  const { amount, paidAmount, balance, currency, dueDate, isOverdue } = invoice;
  const isLeftToPay = balance > 0;
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {headingOf(invoice)}
        </Text>
        <States invoice={invoice} />
      </View>
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[500], marginTop: 2 }}>
        {detailsOf(invoice)}
      </Text>
      <Text
        style={{
          fontSize: 15,
          fontWeight: '700',
          color: isOverdue ? colors.danger : colors.ink[900],
          marginTop: 8,
        }}
      >
        {isLeftToPay
          ? t('common.labelled', {
              label: t('payments.left'),
              value: formatAmount(balance, currency),
            })
          : formatAmount(amount, currency)}
      </Text>
      {isLeftToPay && paidAmount > 0 ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 2 }}>
          {t('payments.paidOf', {
            paid: formatAmount(paidAmount, currency),
            amount: formatAmount(amount, currency),
          })}
        </Text>
      ) : null}
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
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
    <View style={{ alignItems: 'flex-end', gap: 4 }}>
      {states.map((state) => (
        <StatusChip key={state} label={t(`payments.status.${state}`)} color={COLOR_OF[state]} />
      ))}
    </View>
  );
}
