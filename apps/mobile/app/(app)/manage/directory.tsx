import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, colors } from '@klasso/ui-mobile';
import { AccountRow } from '@/components/accounts/account-row';
import { FirstPasswordSheet } from '@/components/accounts/first-password-sheet';
import { NewAccountSheet } from '@/components/accounts/new-account-sheet';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { useAccounts } from '@/lib/api/accounts';
import type { DirectoryKind, StaffMutationResult } from '@/lib/api/staff';

const KINDS: { value: DirectoryKind; label: string }[] = [
  { value: 'teachers', label: 'Enseignants' },
  { value: 'parents', label: 'Parents' },
  { value: 'staff', label: 'Personnel' },
];

/** The accounts of the school, those that were closed included. */
export default function DirectoryScreen() {
  const [kind, setKind] = useState<DirectoryKind>('teachers');
  const [isCreating, setIsCreating] = useState(false);
  const [created, setCreated] = useState<StaffMutationResult | null>(null);
  const { data: accounts, isLoading, refetch } = useAccounts(kind);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ margin: 16, marginBottom: 8 }}>
        <SegmentedTabs tabs={KINDS} value={kind} onChange={setKind} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 96 }}>
        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !accounts ? (
          <ErrorState
            message="Impossible de charger les comptes."
            onRetry={() => void refetch()}
          />
        ) : accounts.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="Aucun compte"
            description="Ajoutez-en un avec le bouton +."
          />
        ) : (
          accounts.map((account) => <AccountRow key={account.id} kind={kind} account={account} />)
        )}
      </ScrollView>

      <Fab label="Ajouter un compte" extended onPress={() => setIsCreating(true)} />

      {isCreating ? (
        <NewAccountSheet
          kind={kind}
          onClose={() => setIsCreating(false)}
          onCreated={(account) => {
            setIsCreating(false);
            setCreated(account);
          }}
        />
      ) : null}
      {created ? <FirstPasswordSheet account={created} onClose={() => setCreated(null)} /> : null}
    </View>
  );
}
