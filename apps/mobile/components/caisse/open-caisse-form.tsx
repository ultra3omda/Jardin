import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, FormField } from '@klasso/ui-mobile';
import { MoneyRefusal } from '@/components/billing/money-refusal';
import { openSession } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSendOnce } from '@/lib/api/use-send-once';
import { readAmount } from '@/lib/billing/millimes';
import { typedAmount } from '@/lib/school/money';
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
    if (openingFloat === null) {
      setError(t('finance.writeCount', { example: typedAmount(120.5) }));
      return;
    }
    setError(undefined);
    open({ openingFloat });
  }

  return (
    <View>
      <EmptyState icon="cash-outline" title={t('caisse.none')} description={t('caisse.noneText')} />
      <FormCard title={t('caisse.open')}>
        <FormField
          label={t('caisse.inDinars', { label: t('caisse.float') })}
          required
          value={float}
          onChangeText={setFloat}
          keyboardType="decimal-pad"
          placeholder={typedAmount(0)}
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
