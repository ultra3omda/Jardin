import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { Button, EmptyState, ErrorState, colors } from '@klasso/ui-mobile';
import { UnpaidRow } from '@/components/billing/unpaid-row';
import { Notice } from '@/components/ui/notice';
import { Refusal } from '@/components/ui/refusal';
import { Reserved } from '@/components/ui/reserved';
import { useRemindUnpaid, useUnpaid } from '@/lib/api/fees';
import { useAuthStore } from '@/lib/auth/store';

/** The instalments families still owe. The direction ticks some and reminds the families. */
export default function ManageUnpaidScreen() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const { data, isLoading, refetch } = useUnpaid(role);
  const reminding = useRemindUnpaid();
  const [selected, setSelected] = useState<string[]>([]);

  if (role !== 'SCHOOL_ADMIN') return <Reserved text={t('unpaid.onlySchool')} />;

  function toggle(id: string): void {
    setSelected((ids) => (ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id]));
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
        {reminding.data ? (
          <View style={{ marginBottom: 16 }}>
            <Notice tone="success" text={t('unpaid.sent', { count: reminding.data.sent })} />
          </View>
        ) : null}

        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !data ? (
          <ErrorState message={t('unpaid.notLoaded')} onRetry={() => void refetch()} />
        ) : data.length === 0 ? (
          <EmptyState
            icon="checkmark-done-outline"
            title={t('unpaid.none')}
            description={t('unpaid.noneText')}
          />
        ) : (
          data.map((instalment) => (
            <UnpaidRow
              key={instalment.installmentId}
              instalment={instalment}
              isSelected={selected.includes(instalment.installmentId)}
              onToggle={() => toggle(instalment.installmentId)}
            />
          ))
        )}
      </ScrollView>

      {selected.length > 0 ? (
        <View
          style={{
            position: 'absolute',
            start: 0,
            end: 0,
            bottom: 0,
            paddingHorizontal: 16,
            paddingTop: 4,
            paddingBottom: 24,
            backgroundColor: colors.paper[50],
          }}
        >
          <Refusal error={reminding.error} />
          <View style={{ marginTop: 8 }}>
            <Button
              label={t('unpaid.remind', { count: selected.length })}
              onPress={() => reminding.mutate(selected, { onSuccess: () => setSelected([]) })}
              loading={reminding.isPending}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
