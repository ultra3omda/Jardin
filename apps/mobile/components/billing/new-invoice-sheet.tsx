import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { BILLING_KEYS, createInvoice } from '@/lib/api/billing';
import { typedAmount } from '@/lib/school/money';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function inThirtyDays(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

interface NewInvoiceSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** An invoice of one line. What was typed is kept when the sheet is closed without creating. */
export function NewInvoiceSheet({ visible, onClose }: NewInvoiceSheetProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(inThirtyDays);
  const [label, setLabel] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const creation = useMutation({
    mutationFn: () =>
      createInvoice({
        studentId: studentId || undefined,
        title: title.trim(),
        dueDate,
        items: [
          {
            label: label.trim(),
            quantity: parseInt(quantity, 10) || 1,
            unitPrice: parseFloat(unitPrice) || 0,
          },
        ],
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: BILLING_KEYS.invoices });
      void qc.invalidateQueries({ queryKey: BILLING_KEYS.stats });
      onClose();
      setStudentId('');
      setTitle('');
      setLabel('');
      setUnitPrice('');
      setQuantity('1');
      setErrors({});
    },
  });

  function submit() {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = t('fields.needed.title');
    if (!label.trim()) e.label = t('finance.lineNeeded');
    if (!(parseFloat(unitPrice) > 0)) {
      e.unitPrice = t('finance.writeAmount', { example: typedAmount(120.5) });
    }
    if (!DATE_RE.test(dueDate)) e.dueDate = t('fields.writeDate');
    setErrors(e);
    if (Object.keys(e).length) return;
    creation.mutate();
  }

  return (
    <FormSheet
      visible={visible}
      title={t('finance.new')}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel={t('common.create')}
          onSubmit={submit}
          onCancel={onClose}
          saving={creation}
        />
      }
    >
      <FormField
        label={t('fields.title')}
        required
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={t('finance.titleExample')}
      />
      <StudentPicker
        value={studentId}
        onChange={setStudentId}
        placeholder={t('finance.forStudent')}
      />
      <FormField
        label={t('finance.line')}
        required
        value={label}
        onChangeText={setLabel}
        error={errors.label}
        placeholder={t('finance.lineExample')}
      />
      <FormField
        label={t('finance.quantity')}
        value={quantity}
        onChangeText={(v) => setQuantity(v.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
      />
      <FormField
        label={t('finance.unitPrice')}
        required
        value={unitPrice}
        onChangeText={setUnitPrice}
        error={errors.unitPrice}
        keyboardType="decimal-pad"
      />
      <FormField
        label={t('finance.dueDate')}
        required
        value={dueDate}
        onChangeText={setDueDate}
        error={errors.dueDate}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
    </FormSheet>
  );
}
