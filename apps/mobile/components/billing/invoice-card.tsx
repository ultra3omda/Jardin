import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { statusLabel, type Invoice, type InvoiceStatus } from '@/lib/api/billing';
import { formatDay } from '@/lib/api/school-day';
import { formatAmount } from '@/lib/school/money';

const STATUS_COLOR: Record<InvoiceStatus, string> = {
  PENDING: colors.warning,
  PARTIAL: colors.status.info500,
  PAID: colors.success,
  OVERDUE: colors.danger,
  CANCELLED: colors.ink[500],
};

interface InvoiceCardProps {
  invoice: Invoice;
  /** What can be done with the invoice. */
  children?: ReactNode;
}

/** An invoice in a list: what it is for, how much, until when. */
export function InvoiceCard({ invoice, children }: InvoiceCardProps) {
  const { t } = useTranslation();
  const { title, amount, currency, status, dueDate } = invoice;
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {title}
        </Text>
        <StatusChip label={statusLabel(status)} color={STATUS_COLOR[status]} />
      </View>
      <Text style={{ fontSize: 14, color: colors.ink[700], marginTop: 6 }}>
        {formatAmount(amount, currency)}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
        {t('payments.due', { day: formatDay(dueDate) })}
      </Text>
      {children}
    </Card>
  );
}
