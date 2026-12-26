import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { numberOf } from '@/lib/billing/invoice-words';
import type { Received } from '@/lib/billing/receive-payment';
import { formatAmount } from '@/lib/school/money';
import { ReceiptButton } from './receipt-button';

/** What was just recorded, what is left to pay, and the receipt for the family. */
export function PaymentReceived({ invoice, payment, isCountedOnce }: Received) {
  const { t } = useTranslation();
  const { balance, currency } = invoice;
  const news = [
    payment &&
      t('finance.receivedAmount', {
        amount: formatAmount(payment.amount, currency),
        number: numberOf(invoice),
      }),
    isCountedOnce && t('finance.countedOnce'),
    balance > 0
      ? t('finance.stillLeft', { amount: formatAmount(balance, currency) })
      : t('finance.settled'),
    payment?.method === 'cash' && payment.isInTill === false && t('finance.outOfTill'),
  ].filter((text): text is string => Boolean(text));
  return (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <View accessibilityRole="alert" style={{ gap: 6 }}>
        {news.map((text) => (
          <Text key={text} style={{ fontSize: 14, lineHeight: 21, color: colors.ink[900] }}>
            {text}
          </Text>
        ))}
      </View>
      {payment ? <ReceiptButton invoice={invoice} payment={payment} /> : null}
    </View>
  );
}
