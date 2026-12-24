import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';

interface NextPageProps {
  /** Names what comes: "Voir les activités suivantes". */
  label: string;
  list: UseInfiniteQueryResult<{ items: unknown[]; total: number }>;
}

/** Closes a list that comes by pages: how much of it is shown, and the way to the rest. */
export function NextPage({ label, list }: NextPageProps) {
  const { t } = useTranslation();
  if (!list.hasNextPage || !list.data) return null;
  const { items, total } = list.data;
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      <Text style={{ fontSize: 13, color: colors.ink[500], textAlign: 'center' }}>
        {t('common.shownOf', { shown: items.length, total })}
      </Text>
      {list.isFetchNextPageError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.danger, textAlign: 'center' }}
        >
          {t('common.moreNotLoaded')}
        </Text>
      ) : null}
      <Button
        label={label}
        variant="secondary"
        loading={list.isFetchingNextPage}
        onPress={() => void list.fetchNextPage()}
      />
    </View>
  );
}
