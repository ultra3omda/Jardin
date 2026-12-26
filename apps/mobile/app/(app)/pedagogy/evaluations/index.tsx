import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Button, EmptyState, ErrorState, Fab, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { EvaluationCard } from '@/components/grades/evaluation-card';
import { EvaluationFilterBar } from '@/components/grades/evaluation-filters';
import { Coming } from '@/components/ui/coming';
import { useEvaluations, type EvaluationFilters } from '@/lib/api/evaluations';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { SPOTS } from '@/lib/illustrations';

/** Keeps the last evaluation above the floating button. */
const ROOM_FOR_BUTTON = 96;
/** A title and two lines of details. */
const CARD_HEIGHT = 96;
const PLACEHOLDERS = [0, 1, 2, 3];

/** Liste des évaluations (admin + enseignant) : toucher pour les notes, + pour en créer une. */
export default function EvaluationsListScreen() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<EvaluationFilters>({});
  const list = useEvaluations(filters);
  const refreshControl = useRefreshControl(list.refetch);
  const total = list.data?.total ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <FlatList
        data={list.data?.items ?? []}
        keyExtractor={({ id }) => id}
        contentContainerStyle={{ padding: 16, paddingBottom: ROOM_FOR_BUTTON }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <>
            <EvaluationFilterBar filters={filters} onChange={setFilters} />
            {total > 0 ? (
              <Text variant="hint" tone="muted" style={{ marginBottom: 12 }}>
                {t('evaluations.count', { count: total })}
              </Text>
            ) : null}
          </>
        }
        ListEmptyComponent={
          <NothingToList
            list={list}
            isFiltered={Boolean(filters.classId || filters.gradePeriodId)}
          />
        }
        ListFooterComponent={<OlderEvaluations list={list} />}
        renderItem={({ item }) => (
          <EvaluationCard
            evaluation={item}
            onOpen={() =>
              router.push({ pathname: '/(app)/pedagogy/evaluations/[id]', params: { id: item.id } })
            }
          />
        )}
      />
      <Fab
        label={t('evaluations.new')}
        extended
        onPress={() => router.push('/(app)/pedagogy/evaluations/new')}
      />
    </View>
  );
}

type EvaluationList = ReturnType<typeof useEvaluations>;

/** Loading, failed or really empty: never one for another. */
function NothingToList({ list, isFiltered }: { list: EvaluationList; isFiltered: boolean }) {
  const { t } = useTranslation();
  if (list.data) {
    return (
      <EmptyState
        {...(isFiltered ? { icon: 'document-text-outline' } : { picture: SPOTS['aucune-note'] })}
        title={t('evaluations.none')}
        description={isFiltered ? t('evaluations.noneFound') : t('evaluations.createFirst')}
      />
    );
  }
  if (list.isError) {
    return (
      <ErrorState
        message={t('evaluations.notLoaded')}
        onRetry={() => {
          void list.refetch();
        }}
      />
    );
  }
  return (
    <Coming label={t('evaluations.loading')} gap={12}>
      {PLACEHOLDERS.map((placeholder) => (
        <Skeleton key={placeholder} height={CARD_HEIGHT} shape="block" />
      ))}
    </Coming>
  );
}

function OlderEvaluations({ list }: { list: EvaluationList }) {
  const { t } = useTranslation();
  if (!list.hasNextPage) return null;
  return (
    <View style={{ gap: 8 }}>
      {list.isFetchNextPageError ? (
        <Text
          variant="hint"
          tone="negative"
          accessibilityRole="alert"
          style={{ textAlign: 'center' }}
        >
          {t('common.moreNotLoaded')}
        </Text>
      ) : null}
      <Button
        label={t('evaluations.earlier')}
        variant="ghost"
        onPress={() => void list.fetchNextPage()}
        loading={list.isFetchingNextPage}
      />
    </View>
  );
}
