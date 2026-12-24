import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { CancelledPayslip, Payslip, PayslipLine } from '@/lib/api/hr';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
import { formatAmount } from '@/lib/school/money';
import { LINE_KIND_LABELS, PAYSLIP_STATUSES } from './labels';
import { LEGAL_NOTICE, capitalized, monthText, whoseEntry } from './texts';

interface PayslipDetailsProps {
  payslip: Payslip;
  /** Takes a line off a draft. */
  onRemove?: (line: PayslipLine) => void;
  isChanging?: boolean;
}

/** What a payslip says, for the direction and for its employee. */
export function PayslipDetails({ payslip, onRemove, isChanging }: PayslipDetailsProps) {
  const { currency, components, baseSalary, grossSalary, totalDeductions, netSalary } = payslip;
  const amount = (text: string) => formatAmount(Number(text), currency);
  return (
    <View style={{ gap: 12 }}>
      <PayslipHeading payslip={payslip} />
      <PayslipHistory payslip={payslip} />
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.paper[100],
          paddingHorizontal: 12,
        }}
      >
        <Row label="Salaire de base" amount={amount(baseSalary)} />
        {components.map((line) => (
          <Row
            key={line.id}
            label={`${line.label} (${LINE_KIND_LABELS[line.kind].toLowerCase()})`}
            amount={`${line.kind === 'DEDUCTION' ? '−' : '+'} ${amount(line.amount)}`}
          >
            {onRemove ? (
              <RemoveLine line={line} disabled={isChanging} onPress={() => onRemove(line)} />
            ) : null}
          </Row>
        ))}
        <Row label="Brut" amount={amount(grossSalary)} />
        <Row label="Retenues" amount={amount(totalDeductions)} />
        <Row
          label="Net à payer"
          amount={amount(netSalary)}
          total={Number(netSalary) < 0 ? PROBLEM_TEXT : colors.ink[900]}
        />
      </View>
      <Text style={{ fontSize: 12, lineHeight: 18, color: colors.ink[500] }}>{LEGAL_NOTICE}</Text>
    </View>
  );
}

function PayslipHeading({ payslip }: { payslip: Payslip }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}>
          {whoseEntry(payslip)}
        </Text>
        <Text style={{ fontSize: 14, color: colors.ink[700] }}>
          {capitalized(monthText(payslip.period))}
        </Text>
      </View>
      <StatusChip {...PAYSLIP_STATUSES[payslip.status]} />
    </View>
  );
}

interface RowProps {
  label: string;
  amount: string;
  /** The colour of the last row, the one that is paid. */
  total?: string;
  children?: ReactNode;
}

function Row({ label, amount, total, children }: RowProps) {
  const style = {
    fontSize: 14,
    lineHeight: 20,
    color: total ?? colors.ink[700],
    fontWeight: total ? ('700' as const) : ('400' as const),
  };
  return (
    <View
      style={{
        borderBottomWidth: total ? 0 : 1,
        borderBottomColor: colors.paper[100],
        paddingVertical: 10,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Text style={{ ...style, flex: 1 }}>{label}</Text>
        <Text style={style}>{amount}</Text>
      </View>
      {children}
    </View>
  );
}

interface RemoveLineProps {
  line: PayslipLine;
  disabled?: boolean;
  onPress: () => void;
}

function RemoveLine({ line, disabled, onPress }: RemoveLineProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Retirer : ${line.label}`}
      hitSlop={8}
      style={{ alignSelf: 'flex-end', marginTop: 4, opacity: disabled ? 0.6 : 1 }}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: PROBLEM_TEXT }}>Retirer</Text>
    </Pressable>
  );
}

/** Where the payslip stands, with what was issued before it for the same month. */
function PayslipHistory({ payslip }: { payslip: Payslip }) {
  const timeZone = useSchoolTimeZone();
  const day = (instant: string) => formatDay(isoDateIn(timeZone, new Date(instant)));
  const { status, issuedAt, currency, cancelledVersions = [] } = payslip;
  const isCancelled = status === 'CANCELLED';
  const last = cancelledVersions.at(-1);
  const before = isCancelled ? cancelledVersions.slice(0, -1) : cancelledVersions;

  const sentences = [
    status === 'ISSUED' && issuedAt ? `Émise le ${day(issuedAt)}` : null,
    isCancelled && last ? `Annulée le ${day(last.cancelledAt)}. Motif : ${last.reason}` : null,
    ...before.map((version) => replacedText(version, day, currency)),
  ];
  return sentences.map((sentence) =>
    sentence ? (
      <Text key={sentence} style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
        {sentence}
      </Text>
    ) : null,
  );
}

function replacedText(
  { issuedAt, cancelledAt, reason, netSalary }: CancelledPayslip,
  day: (instant: string) => string,
  currency: string,
): string {
  const issued = issuedAt ? ` émise le ${day(issuedAt)}` : '';
  const net = formatAmount(Number(netSalary), currency);
  return `Remplace la fiche${issued}, annulée le ${day(cancelledAt)} (net ${net}). Motif : ${reason}`;
}
