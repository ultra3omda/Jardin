import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Fab, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { EvaluationCard } from '@/components/grades/evaluation-card';
import { EvaluationFilterBar } from '@/components/grades/evaluation-filters';
import { useEvaluations, type EvaluationFilters } from '@/lib/api/evaluations';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { SPOTS } from '@/lib/illustrations';

/** Liste des évaluations (admin + enseignant) : toucher pour les notes, + pour en créer une. */
export default function EvaluationsListScreen() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<EvaluationFilters>({});
  const list = useEvaluations(filters);
  const refreshControl = useRefreshControl(list.refetch);
  const total = list.data?.total ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <FlatList
        data={list.data?.items ?? []}
        keyExtractor={({ id }) => id}
        contentContainerStyle={{ padding: 20, paddingBottom: 96 }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <>
            <EvaluationFilterBar filters={filters} onChange={setFilters} />
            {total > 0 ? (
              <Text style={{ fontSize: 12, color: colors.ink[500], marginBottom: 10 }}>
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
        {...(isFiltered
          ? { icon: 'document-text-outline' }
          : { picture: SPOTS['aucune-note'] })}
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
    <View
      style={{ gap: 10 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('evaluations.loading')}
    >
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={76} radius={radius.lg} />
      ))}
    </View>
  );
}

function OlderEvaluations({ list }: { list: EvaluationList }) {
  const { t } = useTranslation();
  if (!list.hasNextPage) return null;
  return (
    <>
      {list.isFetchNextPageError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: PROBLEM_TEXT, textAlign: 'center' }}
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
    </>
  );
}
