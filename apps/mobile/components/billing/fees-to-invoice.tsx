import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Notice, NoticeLink } from '@/components/ui/notice';
import { useUnpaid } from '@/lib/api/fees';
import { useAuthStore } from '@/lib/auth/store';
import { formatAmount } from '@/lib/school/money';

interface FeesToInvoiceProps {
  studentId: string;
  /** Closes the form, which would stay above the page this leads to. */
  onLeave: () => void;
}

/**
 * An invoice written by hand settles no instalment: written for a fee, the family is asked twice.
 * Said as soon as the pupil is chosen, with the way to where their instalments are invoiced.
 */
export function FeesToInvoice({ studentId, onLeave }: FeesToInvoiceProps) {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  // Not known, it holds nobody back.
  const { data: unpaid = [] } = useUnpaid(role, studentId);
  const toInvoice = unpaid.filter(({ invoiceId }) => invoiceId === null);
  const [first] = toInvoice;
  if (!first) return null;

  const total = toInvoice.reduce((sum, { amount }) => sum + amount, 0);
  return (
    <View style={{ marginBottom: 14 }}>
      <Notice
        tone="info"
        text={t('finance.feesToInvoice', {
          name: first.studentName,
          count: toInvoice.length,
          amount: formatAmount(total),
        })}
      >
        <NoticeLink
          href={{ pathname: '/(app)/manage/unpaid', params: { student: studentId } }}
          text={t('manage.entries.unpaid.title')}
          onPress={onLeave}
        />
      </Notice>
    </View>
  );
}
