import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { AmountField } from '@/components/ui/amount-field';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import type { Invoice } from '@/lib/api/billing';
import { useInvoiceForm } from '@/lib/billing/use-invoice-form';
import { formatAmount } from '@/lib/school/money';
import { FeesToInvoice } from './fees-to-invoice';
import { MoneyRefusal } from './money-refusal';

/** As long as the API accepts. */
const LONGEST_TEXT = 200;

interface NewInvoiceSheetProps {
  visible: boolean;
  onCreated: (invoice: Invoice) => void;
  onClose: () => void;
}

/**
 * An invoice of one line. What was typed is kept when the sheet is closed without creating: it asks
 * nothing before it closes.
 */
export function NewInvoiceSheet({ visible, onCreated, onClose }: NewInvoiceSheetProps) {
  const { t } = useTranslation();
  const { texts, errors, total, change, submit, error, isSending } = useInvoiceForm(onCreated);
  return (
    <FormSheet
      visible={visible}
      title={t('finance.new')}
      onClose={onClose}
      isBusy={isSending}
      hasOwnQuestion
      footer={
        <View style={{ gap: 12 }}>
          {total === null ? null : (
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink[900] }}>
              {t('common.labelled', { label: t('finance.total'), value: formatAmount(total) })}
            </Text>
          )}
          <MoneyRefusal
            what={t('finance.notCreated')}
            maybe={t('finance.maybeCreated')}
            error={error}
          />
          <SheetButtons
            label={t('common.create')}
            onSubmit={submit}
            isSubmitting={isSending}
            onClose={onClose}
          />
        </View>
      }
    >
      {/* First: whether an invoice has to be written at all may depend on the pupil. */}
      <StudentPicker
        value={texts.studentId}
        onChange={change('studentId')}
        placeholder={t('finance.forStudent')}
      />
      {texts.studentId ? null : (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: -8, marginBottom: 14 }}>
          {t('finance.withoutStudent')}
        </Text>
      )}
      {/* Once it is sent, nothing leads out of the sheet before the answer. */}
      {texts.studentId && !isSending ? (
        <FeesToInvoice studentId={texts.studentId} onLeave={onClose} />
      ) : null}
      <FormField
        label={t('fields.title')}
        required
        value={texts.title}
        onChangeText={change('title')}
        error={errors.title}
        placeholder={t('finance.titleExample')}
        maxLength={LONGEST_TEXT}
      />
      <FormField
        label={t('finance.line')}
        required
        value={texts.label}
        onChangeText={change('label')}
        error={errors.label}
        placeholder={t('finance.lineExample')}
        maxLength={LONGEST_TEXT}
      />
      <FormField
        label={t('finance.quantity')}
        required
        value={texts.quantity}
        onChangeText={change('quantity')}
        error={errors.quantity}
        keyboardType="number-pad"
      />
      <AmountField
        label={t('finance.unitPrice')}
        required
        value={texts.unitPrice}
        onChangeText={change('unitPrice')}
        error={errors.unitPrice}
      />
      <FormField
        label={t('finance.dueDate')}
        required
        value={texts.dueDate}
        onChangeText={change('dueDate')}
        error={errors.dueDate}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
    </FormSheet>
  );
}
