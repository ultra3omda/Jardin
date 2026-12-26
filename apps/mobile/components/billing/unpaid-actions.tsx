import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, semantic } from '@klasso/ui-mobile';
import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { invoiceInstalments, remindParents, type UnpaidInstalment } from '@/lib/api/fees';
import { newsOfInvoices, newsOfReminders, type News } from '@/lib/billing/unpaid-news';
import { formatAmount } from '@/lib/school/money';

interface UnpaidActionsProps {
  /** What is ticked, at least one instalment. */
  chosen: UnpaidInstalment[];
  onInvoiced: (news: News) => void;
  onReminded: (news: News) => void;
}

const idsOf = (instalments: UnpaidInstalment[]) =>
  instalments.map(({ installmentId }) => installmentId);

/** As the API makes them: one for all that a child owes for one day, whatever the fees. */
const invoicesFor = (instalments: UnpaidInstalment[]): number =>
  new Set(instalments.map(({ studentId, dueDate }) => `${studentId} ${dueDate}`)).size;

/** What can be done with what is ticked. Families see it at once, so each action asks first. */
export function UnpaidActions({ chosen, onInvoiced, onReminded }: UnpaidActionsProps) {
  const { t } = useTranslation();
  const [asked, setAsked] = useState<'invoice' | 'remind' | null>(null);
  const toInvoice = chosen.filter(({ invoiceId }) => invoiceId === null);
  // What is still to come is neither asked for nor invoiced by a reminder.
  const late = chosen.filter(({ overdue }) => overdue);
  const toInvoiceTotal = toInvoice.reduce((sum, { amount }) => sum + amount, 0);
  const invoices = [...new Set(chosen.map(({ invoiceId }) => invoiceId))];
  const payable = invoices.length === 1 ? invoices[0] : null;
  const question = { outdates: ['billing'], onClose: () => setAsked(null) };

  return (
    <View
      style={{
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 24,
        borderTopWidth: 1,
        borderColor: semantic.hairline,
        backgroundColor: semantic.page,
      }}
    >
      {toInvoice.length > 0 ? (
        <Button
          label={t('unpaid.invoice')}
          accessibilityLabel={t('unpaid.invoice')}
          variant="secondary"
          onPress={() => setAsked('invoice')}
        />
      ) : null}
      {payable ? <ReceiveButton invoiceId={payable} /> : null}
      {late.length > 0 ? (
        <Button
          label={t('unpaid.remind')}
          accessibilityLabel={t('unpaid.remind')}
          onPress={() => setAsked('remind')}
        />
      ) : null}

      {asked === 'invoice' ? (
        <ConfirmedAction
          {...question}
          title={t('unpaid.invoiceQuestion', { count: toInvoice.length })}
          message={t('unpaid.invoiceText', {
            count: invoicesFor(toInvoice),
            amount: formatAmount(toInvoiceTotal),
          })}
          confirmLabel={t('unpaid.invoice')}
          notDone={t('unpaid.notInvoiced')}
          act={async () => onInvoiced(newsOfInvoices(await invoiceInstalments(idsOf(toInvoice))))}
        />
      ) : null}
      {asked === 'remind' ? (
        <ConfirmedAction
          {...question}
          title={t('unpaid.remindQuestion', {
            count: new Set(late.map(({ studentId }) => studentId)).size,
          })}
          message={t('unpaid.remindText')}
          // Short: half a phone is narrow, and the question says the rest.
          confirmLabel={t('unpaid.remindNow')}
          notDone={t('unpaid.notReminded')}
          act={async () => onReminded(newsOfReminders(await remindParents(idsOf(late))))}
        />
      ) : null}
    </View>
  );
}

/** Opens the invoices, where payments are recorded. */
function ReceiveButton({ invoiceId }: { invoiceId: string }) {
  const { t } = useTranslation();
  return (
    <Button
      label={t('finance.receive')}
      accessibilityLabel={t('finance.receive')}
      variant="secondary"
      onPress={() =>
        router.push({ pathname: '/(app)/manage/finance', params: { receive: invoiceId } })
      }
    />
  );
}
