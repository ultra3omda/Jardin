import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, FormField, parseDecimal } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { useOpenSession } from '@/lib/api/cash-register';
import { typedAmount } from '@/lib/school/money';
import { FormCard } from './form-card';

/** Opens the cash desk of the day, with what it holds in the morning. */
export function OpenCaisseForm() {
  const { t } = useTranslation();
  const opening = useOpenSession();
  const [float, setFloat] = useState('');
  const [error, setError] = useState<string>();

  function submit() {
    const openingFloat = parseDecimal(float);
    if (openingFloat === null) {
      setError(t('finance.writeCount', { example: typedAmount(120.5) }));
      return;
    }
    setError(undefined);
    opening.mutate({ openingFloat });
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
        <Button label={t('caisse.open')} onPress={submit} loading={opening.isPending} />
        <Refusal error={opening.error} />
      </FormCard>
    </View>
  );
}
