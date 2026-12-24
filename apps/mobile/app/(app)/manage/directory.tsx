import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, colors } from '@klasso/ui-mobile';
import { AccountRow } from '@/components/accounts/account-row';
import { NewAccountSheet } from '@/components/accounts/new-account-sheet';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { useAccounts } from '@/lib/api/accounts';
import type { DirectoryKind } from '@/lib/api/staff';

const KINDS: DirectoryKind[] = ['teachers', 'parents', 'staff'];

/** The accounts of the school, those that were closed included. */
export default function DirectoryScreen() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<DirectoryKind>('teachers');
  const [isCreating, setIsCreating] = useState(false);
  const { data: accounts, isLoading, refetch } = useAccounts(kind);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ margin: 16, marginBottom: 8 }}>
        <SegmentedTabs
          tabs={KINDS.map((value) => ({ value, label: t(`accounts.kinds.${value}`) }))}
          value={kind}
          onChange={setKind}
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 96 }}>
        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !accounts ? (
          <ErrorState message={t('accounts.notLoaded')} onRetry={() => void refetch()} />
        ) : accounts.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title={t('accounts.none')}
            description={t('accounts.addFirst')}
          />
        ) : (
          accounts.map((account) => <AccountRow key={account.id} kind={kind} account={account} />)
        )}
      </ScrollView>

      <Fab label={t('accounts.add')} extended onPress={() => setIsCreating(true)} />

      {isCreating ? <NewAccountSheet kind={kind} onClose={() => setIsCreating(false)} /> : null}
    </View>
  );
}
