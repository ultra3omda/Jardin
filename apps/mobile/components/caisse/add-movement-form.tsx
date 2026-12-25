import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, parseDecimal } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { Refusal } from '@/components/ui/refusal';
import { useAddMovement, type MovementKind } from '@/lib/api/cash-register';
import { typedAmount } from '@/lib/school/money';
import { FormCard } from './form-card';

const KINDS: readonly MovementKind[] = ['INCOME', 'EXPENSE'];

/** Records what comes into the open cash desk, or goes out of it. */
export function AddMovementForm({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const adding = useAddMovement();
  const [kind, setKind] = useState<MovementKind>('INCOME');
  const [typed, setTyped] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; label?: string }>({});

  function submit() {
    const amount = parseDecimal(typed) ?? 0;
    const isNamed = label.trim() !== '';
    setErrors({
      amount: amount > 0 ? undefined : t('finance.writeAmount', { example: typedAmount(120.5) }),
      label: isNamed ? undefined : t('finance.lineNeeded'),
    });
    if (amount <= 0 || !isNamed) return;
    adding.mutate(
      { sessionId, kind, amount, label: label.trim() },
      {
        onSuccess: () => {
          setTyped('');
          setLabel('');
        },
      },
    );
  }

  return (
    <FormCard title={t('caisse.newMovement')}>
      <View style={{ marginBottom: 14 }}>
        <SegmentedTabs
          tabs={KINDS.map((value) => ({ value, label: t(`caisse.kinds.${value}`) }))}
          value={kind}
          onChange={setKind}
        />
      </View>
      <FormField
        label={t('caisse.inDinars', { label: t('finance.amount') })}
        required
        value={typed}
        onChangeText={setTyped}
        keyboardType="decimal-pad"
        placeholder={typedAmount(0)}
        error={errors.amount}
      />
      <FormField
        label={t('caisse.label')}
        required
        value={label}
        onChangeText={setLabel}
        placeholder={t('caisse.labelExample')}
        error={errors.label}
      />
      <Button label={t('caisse.add')} onPress={submit} loading={adding.isPending} />
      <Refusal error={adding.error} />
    </FormCard>
  );
}
