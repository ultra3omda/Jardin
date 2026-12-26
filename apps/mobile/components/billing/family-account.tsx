import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View, type TextStyle } from 'react-native';

import { Icon, Notice, StatusChip, Tap, Text, semantic } from '@klasso/ui-mobile';
import type { Invoice } from '@/lib/api/billing';
import { sumOutstanding } from '@/lib/billing/outstanding';
import { SPOTS } from '@/lib/illustrations';
import { formatAmount } from '@/lib/school/money';
import { FamilyInvoice } from './family-invoice';

/** Side of the picture shown when nothing is left to pay, in points. */
const ALL_PAID_PICTURE_SIDE = 72;

/** What the family came to read: a figure in Public Sans, in ink, late or not (MASTER.md § 5). */
const AMOUNT: TextStyle = { fontSize: 28, lineHeight: 34 };

/**
 * The account of a family: what is left to pay first, then its invoices. While something is left
 * to pay, those that are paid wait folded under it, with their receipts.
 */
export function FamilyAccount({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  const due = sumOutstanding(invoices);
  const paid = due > 0 ? invoices.filter(({ status }) => status === 'PAID') : [];
  const others = invoices.filter((invoice) => !paid.includes(invoice));
  return (
    <>
      {due > 0 ? (
        <>
          <Balance due={due} late={sumOutstanding(invoices.filter(({ isOverdue }) => isOverdue))} />
          <Notice role="info" style={{ marginBottom: 16 }}>
            {t('payments.payAtSchool')}
          </Notice>
        </>
      ) : (
        <AllPaid />
      )}
      {others.map((invoice) => (
        <FamilyInvoice key={invoice.id} invoice={invoice} />
      ))}
      {paid.length > 0 ? <PaidOnes invoices={paid} /> : null}
    </>
  );
}

/** What is left to pay for all the children. What is late is said by a chip, never by a red figure. */
function Balance({ due, late }: { due: number; late: number }) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="summary" style={{ gap: 4, marginBottom: 16 }}>
      <Text variant="hint" tone="muted">
        {t('payments.balance')}
      </Text>
      <Text variant="section" style={AMOUNT}>
        {formatAmount(due)}
      </Text>
      {late > 0 ? (
        <StatusChip
          domain="invoice"
          value="OVERDUE"
          label={t('common.labelled', { label: t('finance.late'), value: formatAmount(late) })}
          style={{ marginTop: 4 }}
        />
      ) : null}
    </View>
  );
}

/** Nothing is left to pay: said before the list of what was paid. */
function AllPaid() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="summary"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}
    >
      <Image
        source={SPOTS['tout-est-regle']}
        resizeMode="contain"
        accessible={false}
        style={{ width: ALL_PAID_PICTURE_SIDE, height: ALL_PAID_PICTURE_SIDE }}
      />
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle">{t('payments.allPaid')}</Text>
        <Text variant="hint" tone="muted">
          {t('payments.allPaidText')}
        </Text>
      </View>
    </View>
  );
}

/** The invoices that ask for nothing more, one press away: their documents are kept there. */
function PaidOnes({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: semantic.hairline, marginTop: 4 }}>
      <Tap
        onPress={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        accessibilityState={{ expanded: isOpen }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
      >
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {t('payments.paidOnes', { number: invoices.length })}
        </Text>
        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} tone="muted" />
      </Tap>
      {isOpen
        ? invoices.map((invoice) => <FamilyInvoice key={invoice.id} invoice={invoice} />)
        : null}
    </View>
  );
}
