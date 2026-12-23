import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, FormField, parseDecimal } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { useCloseSession, type CloseSessionResult } from '@/lib/api/cash-register';
import { typedAmount } from '@/lib/school/money';
import { FormCard } from './form-card';

interface CloseCaisseFormProps {
  sessionId: string;
  onClosed: (result: CloseSessionResult) => void;
}

/** Closes the cash desk with the money really counted in it. */
export function CloseCaisseForm({ sessionId, onClosed }: CloseCaisseFormProps) {
  const { t } = useTranslation();
  const closing = useCloseSession();
  const [counted, setCounted] = useState('');
  const [error, setError] = useState<string>();

  function submit() {
    const countedAmount = parseDecimal(counted);
    if (countedAmount === null) {
      setError(t('finance.writeCount', { example: typedAmount(120.5) }));
      return;
    }
    setError(undefined);
    closing.mutate({ sessionId, countedAmount }, { onSuccess: onClosed });
  }

  return (
    <FormCard title={t('caisse.close')}>
      <FormField
        label={t('caisse.inDinars', { label: t('caisse.counted') })}
        required
        value={counted}
        onChangeText={setCounted}
        keyboardType="decimal-pad"
        placeholder={typedAmount(0)}
        error={error}
        hint={t('caisse.countedHint')}
      />
      <Button
        label={t('caisse.close')}
        variant="danger"
        loading={closing.isPending}
        onPress={submit}
      />
      <Refusal error={closing.error} />
    </FormCard>
  );
}
