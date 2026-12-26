import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState } from '@klasso/ui-mobile';
import { MoneyRefusal } from '@/components/billing/money-refusal';
import { AmountField } from '@/components/ui/amount-field';
import { openSession } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSendOnce } from '@/lib/api/use-send-once';
import { countProblem } from '@/lib/billing/amount-problem';
import { readAmount } from '@/lib/billing/millimes';
import { FormCard } from './form-card';
import { useUnsavedInTill } from './unsaved-till';

/** Opens the cash desk of the day, with what it holds in the morning. */
export function OpenCaisseForm() {
  const { t } = useTranslation();
  const opening = useMoneyWrite(openSession);
  const open = useSendOnce(opening.mutateAsync);
  const [float, setFloat] = useState('');
  const [error, setError] = useState<string>();
  useUnsavedInTill(float !== '', opening);

  function submit() {
    const openingFloat = readAmount(float);
    setError(countProblem(float));
    if (openingFloat !== null) open({ openingFloat });
  }

  return (
    <View>
      <EmptyState icon="cash-outline" title={t('caisse.none')} description={t('caisse.noneText')} />
      <FormCard title={t('caisse.open')}>
        <AmountField
          label={t('caisse.inDinars', { label: t('caisse.float') })}
          required
          value={float}
          onChangeText={setFloat}
          error={error}
          hint={t('caisse.floatHint')}
        />
        <View style={{ gap: 12 }}>
          <MoneyRefusal
            what={t('caisse.notOpened')}
            maybe={t('caisse.maybeOpened')}
            error={opening.error}
          />
          <Button label={t('caisse.open')} onPress={submit} loading={opening.isPending} />
        </View>
      </FormCard>
    </View>
  );
}
