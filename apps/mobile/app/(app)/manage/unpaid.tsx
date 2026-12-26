import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { UnpaidActions } from '@/components/billing/unpaid-actions';
import { UnpaidNews } from '@/components/billing/unpaid-news';
import { UnpaidOfOnePupil } from '@/components/billing/unpaid-of-one-pupil';
import { EveryUnpaid, UnpaidRow } from '@/components/billing/unpaid-row';
import { Coming } from '@/components/ui/coming';
import { Reserved } from '@/components/ui/reserved';
import { MOST_UNPAID, useUnpaid, type UnpaidInstalment } from '@/lib/api/fees';
import { useAuthStore } from '@/lib/auth/store';
import type { News } from '@/lib/billing/unpaid-news';
import { useRefreshControl } from '@/lib/use-refresh-control';

/**
 * What families owe and is late. The direction invoices it, collects it or reminds the parents.
 * With `?student=…`, what one pupil owes, late or still to come: the form of an invoice leads there.
 */
export default function ManageUnpaidScreen() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const { student } = useLocalSearchParams<{ student?: string }>();
  const { data, isLoading, refetch } = useUnpaid(role, student);

  if (role !== 'SCHOOL_ADMIN') return <Reserved text={t('unpaid.onlySchool')} />;
  if (data) {
    return <UnpaidList key={student} unpaid={data} isOfOnePupil={!!student} refetch={refetch} />;
  }
  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: semantic.page }}>
      {isLoading ? (
        <Coming label={t('common.loading')} gap={12}>
          {ROWS_COMING.map((row) => (
            <Skeleton key={row} height={ROW_COMING_HEIGHT} shape="block" />
          ))}
        </Coming>
      ) : (
        <ErrorState message={t('unpaid.notLoaded')} onRetry={() => void refetch()} />
      )}
    </View>
  );
}

/** The rows of the list that is on its way, at their height. */
const ROWS_COMING = [0, 1, 2, 3];
const ROW_COMING_HEIGHT = 128;

const NOTHING: ReadonlySet<string> = new Set();

interface UnpaidListProps {
  unpaid: UnpaidInstalment[];
  isOfOnePupil: boolean;
  refetch: () => Promise<unknown>;
}

function UnpaidList({ unpaid, isOfOnePupil, refetch }: UnpaidListProps) {
  const { t } = useTranslation();
  const refreshControl = useRefreshControl(refetch);
  const [ticked, setTicked] = useState(NOTHING);
  const [news, setNews] = useState<News | null>(null);
  // What was paid meanwhile is no longer in the list, hence no longer chosen.
  const chosen = unpaid.filter(({ installmentId }) => ticked.has(installmentId));
  const isAllTicked = chosen.length === unpaid.length;

  /** What was done before has been read by whoever goes on. */
  function tick(ids: string[]): void {
    setNews(null);
    setTicked(new Set(ids));
  }
  const toggle = (id: string) =>
    tick(ticked.has(id) ? [...ticked].filter((one) => one !== id) : [...ticked, id]);

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      {news ? <UnpaidNews news={news} /> : null}
      <FlatList
        data={unpaid}
        keyExtractor={({ installmentId }) => installmentId}
        renderItem={({ item }) => (
          <UnpaidRow
            instalment={item}
            isTicked={ticked.has(item.installmentId)}
            onToggle={() => toggle(item.installmentId)}
            withState={isOfOnePupil}
          />
        )}
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16 }}
        ListHeaderComponent={
          <>
            {isOfOnePupil ? <UnpaidOfOnePupil name={unpaid[0]?.studentName} /> : null}
            {unpaid.length > 0 ? (
              <EveryUnpaid
                instalments={unpaid}
                isTicked={isAllTicked}
                onToggle={() => tick(isAllTicked ? [] : unpaid.map((one) => one.installmentId))}
              />
            ) : null}
            {unpaid.length === MOST_UNPAID ? (
              <Text variant="hint" tone="muted" style={{ marginBottom: 12 }}>
                {t('unpaid.tooMany', { shown: MOST_UNPAID })}
              </Text>
            ) : null}
          </>
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkmark-done-outline"
            title={t(isOfOnePupil ? 'unpaid.onePupil.none' : 'unpaid.none')}
            description={t(isOfOnePupil ? 'unpaid.onePupil.noneText' : 'unpaid.noneText')}
          />
        }
      />
      {chosen.length > 0 ? (
        <UnpaidActions
          chosen={chosen}
          onInvoiced={setNews}
          onReminded={(sent) => {
            setTicked(NOTHING);
            setNews(sent);
          }}
        />
      ) : null}
    </View>
  );
}
