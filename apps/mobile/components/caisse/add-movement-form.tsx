import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField } from '@klasso/ui-mobile';
import { MoneyRefusal } from '@/components/billing/money-refusal';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { Notice } from '@/components/ui/notice';
import { addMovement, type MovementKind, type NewMovement } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSendOnce } from '@/lib/api/use-send-once';
import { readAmount } from '@/lib/billing/millimes';
import { typedAmount } from '@/lib/school/money';
import { FormCard } from './form-card';
import { useUnsavedInTill } from './unsaved-till';

const KINDS: readonly MovementKind[] = ['INCOME', 'EXPENSE'];
/** As long as the API accepts. */
const LONGEST_LABEL = 160;

/** Records what comes into the open cash desk, or goes out of it. */
export function AddMovementForm({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const adding = useMoneyWrite(addMovement);
  const add = useSendOnce(async (movement: NewMovement) => {
    await adding.mutateAsync(movement);
    setTyped('');
    setLabel('');
  });
  const [kind, setKind] = useState<MovementKind>('INCOME');
  const [typed, setTyped] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; label?: string }>({});
  useUnsavedInTill(typed !== '' || label !== '', adding);

  function submit() {
    const amount = readAmount(typed);
    const name = label.trim();
    setErrors({
      amount: amount ? undefined : t('finance.writeAmount', { example: typedAmount(120.5) }),
      label: name ? undefined : t('finance.lineNeeded'),
    });
    if (amount && name) add({ sessionId, kind, amount, label: name });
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
        maxLength={LONGEST_LABEL}
        error={errors.label}
      />
      <View style={{ gap: 12 }}>
        <MoneyRefusal
          what={t('caisse.notAdded')}
          maybe={t('caisse.maybeAdded')}
          error={adding.error}
        />
        {adding.isSuccess ? <Notice tone="success" text={t('caisse.added')} /> : null}
        <Button label={t('caisse.add')} onPress={submit} loading={adding.isPending} />
      </View>
    </FormCard>
  );
}
