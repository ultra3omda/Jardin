import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { AmountField } from '@/components/ui/amount-field';
import {
  HR_KEY,
  addPayslipLine,
  type NewPayslipLine,
  type Payslip,
  type PayslipLineKind,
} from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { readAmount } from '@/lib/billing/millimes';
import i18n, { currentIntlLocale } from '@/lib/i18n';
import { typedAmount } from '@/lib/school/money';
import { amountProblem, hasProblem } from './form-checks';
import { LINE_KINDS, namesOf, optionsOf } from './labels';
import { NotDone } from '@/components/ui/not-done';
import { PAYSLIP_CHANGE } from './payslip-frame';

const MAX_LABEL = 160;

/** An example of what to type. */
const A_BONUS = 100;

const EMPTY = { label: '', kind: 'EARNING' as PayslipLineKind, amount: '' };

const problemsOf = ({ label, amount }: typeof EMPTY) => ({
  label: label.trim() ? undefined : i18n.t('hr.problems.label'),
  amount: amountProblem(amount, i18n.t('hr.problems.amount')),
});

/** The line that is typed. It stays until the school has recorded it, then makes room. */
function useLineForm(payslipId: string) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(EMPTY);
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  const adding = useMutation({
    mutationFn: (line: NewPayslipLine) => addPayslipLine(payslipId, line),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      setTexts(EMPTY);
    },
    mutationKey: PAYSLIP_CHANGE,
  });
  const send = useSendOnce(adding.mutateAsync);
  return {
    texts,
    problems,
    adding,
    change: (part: Partial<typeof EMPTY>) => setTexts((before) => ({ ...before, ...part })),
    add: () => {
      const found = problemsOf(texts);
      const amount = readAmount(texts.amount);
      setProblems(found);
      if (amount === null || hasProblem(found)) return;
      send({ label: texts.label.trim(), kind: texts.kind, amount });
    },
  };
}

const isSameText = (one: string, other: string): boolean =>
  one.trim().localeCompare(other.trim(), currentIntlLocale(), { sensitivity: 'base' }) === 0;

const TWINS = {
  EARNING: 'hr.payslips.twinEarning',
  DEDUCTION: 'hr.payslips.twinDeduction',
} as const satisfies Record<PayslipLineKind, string>;

/** Says that the same line is already there: often a mistake, and sometimes two bonuses. */
function twinText({ components }: Payslip, { label, kind }: typeof EMPTY): string | undefined {
  const twin = components.find((line) => line.kind === kind && isSameText(line.label, label));
  return twin && i18n.t(TWINS[kind], { label: twin.label });
}

/** Adds an earning or a deduction to a draft. The totals come back from the server. */
export function PayslipLineForm({ payslip }: { payslip: Payslip }) {
  const { t } = useTranslation();
  const { texts, problems, adding, change, add } = useLineForm(payslip.id);
  return (
    <View>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 14, fontWeight: '700', color: colors.ink[900], marginBottom: 10 }}
      >
        {t('hr.payslips.addEither')}
      </Text>
      <FormField
        label={t('hr.payslips.label')}
        required
        value={texts.label}
        onChangeText={(label) => change({ label })}
        error={problems.label}
        hint={twinText(payslip, texts)}
        placeholder={t('hr.payslips.labelExample')}
        maxLength={MAX_LABEL}
      />
      <Picker
        label={t('fields.type')}
        required
        value={texts.kind}
        onChange={(kind) => change({ kind: kind as PayslipLineKind })}
        options={optionsOf(namesOf(LINE_KINDS))}
      />
      <AmountField
        label={t('hr.inDinars', { label: t('hr.payslips.amount') })}
        required
        value={texts.amount}
        onChangeText={(amount) => change({ amount })}
        error={problems.amount}
        placeholder={typedAmount(A_BONUS)}
      />
      <View style={{ gap: 8 }}>
        <NotDone what={t('hr.payslips.lineNotAdded')} error={adding.error} />
        <Button
          label={t('common.add')}
          variant="secondary"
          onPress={add}
          loading={adding.isPending}
        />
      </View>
    </View>
  );
}
