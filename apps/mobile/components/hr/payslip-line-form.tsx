import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { HR_KEY, addPayslipLine, type Payslip, type PayslipLineKind } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { amountProblem, hasProblem } from './form-checks';
import { LINE_KIND_LABELS, optionsOf } from './labels';
import { NotDone } from '@/components/ui/not-done';

const MAX_LABEL = 160;

const EMPTY = { label: '', kind: 'EARNING' as PayslipLineKind, amount: '' };

const problemsOf = ({ label, amount }: typeof EMPTY) => ({
  label: label.trim() ? undefined : 'Donnez un libellé à cette ligne.',
  amount: amountProblem(amount, 'Indiquez le montant.'),
});

/** The line that is typed. It stays until the school has recorded it, then makes room. */
function useLineForm(payslipId: string) {
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(EMPTY);
  const [problems, setProblems] = useState<Partial<ReturnType<typeof problemsOf>>>({});
  const adding = useMutation({
    mutationFn: ({ label, kind, amount }: typeof EMPTY) =>
      addPayslipLine(payslipId, { label: label.trim(), kind, amount: Number(amount) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      setTexts(EMPTY);
    },
  });
  const send = useSendOnce(adding.mutateAsync);
  return {
    texts,
    problems,
    adding,
    change: (part: Partial<typeof EMPTY>) => setTexts((before) => ({ ...before, ...part })),
    add: () => {
      const found = problemsOf(texts);
      setProblems(found);
      if (!hasProblem(found)) send(texts);
    },
  };
}

const isSameText = (one: string, other: string): boolean =>
  one.trim().localeCompare(other.trim(), 'fr', { sensitivity: 'base' }) === 0;

/** Adds an earning or a deduction to a draft. The totals come back from the server. */
export function PayslipLineForm({ payslip }: { payslip: Payslip }) {
  const { texts, problems, adding, change, add } = useLineForm(payslip.id);
  const { label, kind, amount } = texts;
  // The same line twice is often a mistake, and sometimes two bonuses.
  const twin = payslip.components.find(
    (line) => line.kind === kind && isSameText(line.label, label),
  );
  return (
    <View>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 14, fontWeight: '700', color: colors.ink[900], marginBottom: 10 }}
      >
        Ajouter un gain ou une retenue
      </Text>
      <FormField
        label="Libellé"
        required
        value={label}
        onChangeText={(text) => change({ label: text })}
        error={problems.label}
        hint={twin && `« ${twin.label} » est déjà sur cette fiche.`}
        placeholder="Prime de rentrée"
        maxLength={MAX_LABEL}
      />
      <Picker
        label="Type"
        required
        value={kind}
        onChange={(chosen) => change({ kind: chosen as PayslipLineKind })}
        options={optionsOf(LINE_KIND_LABELS)}
      />
      <FormField
        label="Montant (TND)"
        required
        value={amount}
        onChangeText={(text) => change({ amount: text })}
        error={problems.amount}
        keyboardType="decimal-pad"
        placeholder="100.000"
      />
      <View style={{ gap: 8 }}>
        <NotDone what="La ligne n'est pas ajoutée." error={adding.error} />
        <Button label="Ajouter" variant="secondary" onPress={add} loading={adding.isPending} />
      </View>
    </View>
  );
}
