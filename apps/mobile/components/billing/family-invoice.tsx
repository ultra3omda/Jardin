import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';
import { invoicePdfPath, type Invoice } from '@/lib/api/billing';
import { savesDocuments } from '@/lib/api/documents';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { methodName, numberOf, paymentDay } from '@/lib/billing/invoice-words';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';
import { InvoiceCard } from './invoice-card';
import { PdfButton } from './pdf-button';
import { ReceiptButton } from './receipt-button';

/** An invoice as a family reads it: what the school received for it, and its documents. */
export function FamilyInvoice({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const isSaved = savesDocuments();
  const label = t(isSaved ? 'payments.download' : 'payments.open');
  return (
    <InvoiceCard invoice={invoice}>
      <View style={{ marginTop: 4 }}>
        {invoice.payments.length > 0 ? <PaymentsReceived invoice={invoice} /> : null}
        <PdfButton
          path={invoicePdfPath(invoice.id)}
          fileName={`facture-${invoice.number ?? invoice.id}`}
          label={label}
          spoken={t('common.labelled', { label, value: numberOf(invoice) })}
          problem={t(isSaved ? 'payments.notDownloaded' : 'payments.notOpened')}
        />
      </View>
    </InvoiceCard>
  );
}

/** What the school received, day by day, each with its receipt: under a hairline, in the card. */
function PaymentsReceived({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  return (
    <View
      style={{
        gap: 8,
        paddingTop: 12,
        marginTop: 8,
        marginBottom: 8,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
      }}
    >
      <Text variant="hintStrong">{t('payments.history')}</Text>
      {invoice.payments.map((payment) => (
        <View key={payment.id}>
          <Text variant="hint">
            {listOf([
              formatAmount(payment.amount, invoice.currency),
              methodName(payment.method),
              paymentDay(payment, zone),
            ])}
          </Text>
          <ReceiptButton invoice={invoice} payment={payment} />
        </View>
      ))}
    </View>
  );
}
