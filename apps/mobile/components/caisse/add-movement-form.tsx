import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, haptic } from '@klasso/ui-mobile';
import { MoneyRefusal } from '@/components/billing/money-refusal';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { AmountField } from '@/components/ui/amount-field';
import { Notice } from '@/components/ui/notice';
import { addMovement, type MovementKind, type NewMovement } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSendOnce } from '@/lib/api/use-send-once';
import { amountProblem } from '@/lib/billing/amount-problem';
import { readAmount } from '@/lib/billing/millimes';
import { FormCard } from './form-card';
import { useUnsavedInTill } from './unsaved-till';

const KINDS: readonly MovementKind[] = ['INCOME', 'EXPENSE'];
/** As long as the API accepts. */
const LONGEST_LABEL = 160;

/** Records what comes into the open cash desk, or goes out of it. */
export function AddMovementForm({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const { kind, typed, label, errors, adding, onKind, onAmount, onLabel, submit } =
    useNewMovement(sessionId);
  const isAdded = adding.isSuccess;
  // The hand is told too, once for each movement that is recorded.
  useEffect(() => {
    if (isAdded) haptic('success');
  }, [isAdded]);

  return (
    <FormCard title={t('caisse.newMovement')}>
      <View style={{ marginBottom: 16 }}>
        <SegmentedTabs
          tabs={KINDS.map((value) => ({ value, label: t(`caisse.kinds.${value}`) }))}
          value={kind}
          onChange={onKind}
        />
      </View>
      <AmountField
        label={t('caisse.inDinars', { label: t('finance.amount') })}
        required
        value={typed}
        onChangeText={onAmount}
        error={errors.amount}
      />
      <FormField
        label={t('caisse.label')}
        required
        value={label}
        onChangeText={onLabel}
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

/** What is typed of a movement, and what became of the one before. */
function useNewMovement(sessionId: string) {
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

  /** Beside what is wrong with this one, « Mouvement ajouté. » would be read as said of it. */
  function forgetTheOneBefore() {
    if (adding.isSuccess) adding.reset();
  }
  const changing =
    <Value,>(set: (value: Value) => void) =>
    (value: Value) => {
      forgetTheOneBefore();
      set(value);
    };

  function submit() {
    forgetTheOneBefore();
    const amount = readAmount(typed);
    const name = label.trim();
    setErrors({
      amount: amountProblem(typed),
      label: name ? undefined : t('finance.lineNeeded'),
    });
    if (amount && name) add({ sessionId, kind, amount, label: name });
  }

  return {
    kind,
    typed,
    label,
    errors,
    adding,
    onKind: changing(setKind),
    onAmount: changing(setTyped),
    onLabel: changing(setLabel),
    submit,
  };
}
