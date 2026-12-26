import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, haptic } from '@klasso/ui-mobile';
import { MoneyRefusal } from '@/components/billing/money-refusal';
import { AmountField } from '@/components/ui/amount-field';
import { Notice } from '@/components/ui/notice';
import { closeSession, type CashSession, type Closure, type Count } from '@/lib/api/cash-register';
import { ApiError } from '@/lib/api/client';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSendOnce } from '@/lib/api/use-send-once';
import { countProblem } from '@/lib/billing/amount-problem';
import { gapOf, readAmount } from '@/lib/billing/millimes';
import { formatAmount } from '@/lib/school/money';
import { CountVerdict } from './count-verdict';
import { FormCard } from './form-card';
import { useUnsavedInTill } from './unsaved-till';

/** As long as the API accepts. */
const LONGEST_NOTE = 500;

interface CloseCaisseFormProps {
  session: CashSession;
  onClosed: (closure: Closure) => void;
}

/** Closes the cash desk with the money really counted in it. A difference has to be explained. */
export function CloseCaisseForm({ session, onClosed }: CloseCaisseFormProps) {
  const { t } = useTranslation();
  const closing = useMoneyWrite(closeSession);
  const close = useSendOnce(async (count: Count) => {
    // Where a closing really leaves, once however often the button is pressed: the hand is warned.
    haptic('warning');
    onClosed(await closing.mutateAsync(count));
  });
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const [isChecked, setChecked] = useState(false);
  useUnsavedInTill(typed !== '' || note !== '', closing);

  const countedAmount = readAmount(typed);
  const variance = countedAmount === null ? null : gapOf(session.liveExpected, countedAmount);
  const notes = variance ? note.trim() : undefined;

  function submit() {
    setChecked(true);
    if (countedAmount === null || notes === '') return;
    close({ sessionId: session.id, countedAmount, notes });
  }

  return (
    <FormCard title={t('caisse.close')} help={t('caisse.closeWarning')}>
      <AmountField
        label={t('caisse.inDinars', { label: t('caisse.counted') })}
        required
        value={typed}
        onChangeText={setTyped}
        error={isChecked ? countProblem(typed) : undefined}
        hint={t('caisse.countedHint')}
      />
      {variance === null ? null : (
        <View accessibilityLiveRegion="polite" style={{ marginBottom: 16 }}>
          <CountVerdict variance={variance} />
        </View>
      )}
      {variance ? (
        <FormField
          label={t('caisse.note')}
          required
          multiline
          value={note}
          onChangeText={setNote}
          maxLength={LONGEST_NOTE}
          error={isChecked && notes === '' ? t('caisse.noteNeeded') : undefined}
          hint={t('caisse.explain')}
        />
      ) : null}
      <View style={{ gap: 12 }}>
        <NotClosed error={closing.error} />
        {/* Outlined: the filled button of the page records a movement. */}
        <Button
          label={t('caisse.close')}
          variant="secondary"
          loading={closing.isPending}
          onPress={submit}
        />
      </View>
    </FormCard>
  );
}

/** What the cash desk should hold, when money came in or went out during the count. */
function newlyExpected(error: Error | null): number | undefined {
  if (!(error instanceof ApiError) || error.code !== 'VARIANCE_NOTE_REQUIRED') return undefined;
  const expected = error.details?.expected;
  return typeof expected === 'number' ? expected : undefined;
}

function NotClosed({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  const expected = newlyExpected(error);
  if (expected === undefined) {
    return (
      <MoneyRefusal what={t('caisse.notClosed')} maybe={t('caisse.maybeClosed')} error={error} />
    );
  }
  return <Notice tone="error" text={t('caisse.newExpected', { amount: formatAmount(expected) })} />;
}
