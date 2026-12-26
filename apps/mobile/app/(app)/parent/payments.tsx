import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { EmptyState, ErrorState, Skeleton, semantic } from '@klasso/ui-mobile';
import { FamilyAccount } from '@/components/billing/family-account';
import { Coming } from '@/components/ui/coming';
import { useMyInvoices } from '@/lib/api/parent';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The invoices that are on their way, at their height. */
const INVOICES_COMING = [0, 1, 2];
const INVOICE_COMING_HEIGHT = 144;

/** What a family has paid and still has to pay, for all its children. */
export default function ParentPaymentsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyInvoices();
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      tabIndex={0}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {isLoading ? (
        <PaymentsComing />
      ) : !data ? (
        <ErrorState message={t('payments.notLoaded')} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          picture={SPOTS['aucune-facture']}
          title={t('payments.none')}
          description={t('payments.nothingDue')}
        />
      ) : (
        <FamilyAccount invoices={data.items} />
      )}
    </ScrollView>
  );
}

/** What is left to pay, then the invoices: their places while they come. */
function PaymentsComing() {
  const { t } = useTranslation();
  return (
    <Coming label={t('common.loading')} gap={12}>
      <Skeleton width="40%" height={14} />
      <Skeleton width="60%" height={34} />
      {INVOICES_COMING.map((invoice) => (
        <Skeleton key={invoice} height={INVOICE_COMING_HEIGHT} shape="block" />
      ))}
    </Coming>
  );
}
