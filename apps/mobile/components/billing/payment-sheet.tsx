import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { BILLING_KEYS, recordPayment, type Invoice } from '@/lib/api/billing';
import { formatAmount, typedAmount } from '@/lib/school/money';

const METHODS = ['cash', 'bank_transfer', 'cheque', 'card'] as const;

interface PaymentSheetProps {
  invoice: Invoice;
  /** The means of payment, kept by the page from one payment to the next. */
  method: string;
  onMethodChange: (method: string) => void;
  onClose: () => void;
}

/** Records what a family has just paid of an invoice. */
export function PaymentSheet({ invoice, method, onMethodChange, onClose }: PaymentSheetProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [amount, setAmount] = useState(String(invoice.amount));
  const [error, setError] = useState<string>();

  const payment = useMutation({
    mutationFn: () => recordPayment(invoice.id, { amount: parseFloat(amount), method }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: BILLING_KEYS.invoices });
      void qc.invalidateQueries({ queryKey: BILLING_KEYS.stats });
      onClose();
    },
  });

  function submit() {
    if (!(parseFloat(amount) > 0)) {
      setError(t('finance.writeAmount', { example: typedAmount(120.5) }));
      return;
    }
    setError(undefined);
    payment.mutate();
  }

  return (
    <FormSheet
      visible
      title={t('finance.receive')}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel={t('finance.receiveIt')}
          onSubmit={submit}
          onCancel={onClose}
          saving={payment}
        />
      }
    >
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 12 }}>
        {t('common.labelled', {
          label: invoice.title,
          value: formatAmount(invoice.amount, invoice.currency),
        })}
      </Text>
      <FormField
        label={t('finance.amount')}
        required
        value={amount}
        onChangeText={setAmount}
        error={error}
        keyboardType="decimal-pad"
      />
      <Picker
        label={t('finance.method')}
        value={method}
        onChange={onMethodChange}
        options={METHODS.map((value) => ({ value, label: t(`finance.methods.${value}`) }))}
      />
    </FormSheet>
  );
}
