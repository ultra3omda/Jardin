import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { WrittenText } from '@/components/ui/written-text';
import type { CancelledPayslip, Payslip, PayslipLine, PayslipLineKind } from '@/lib/api/hr';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
import i18n from '@/lib/i18n';
import { asTitle } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';
import { PAYSLIP_COLORS, PAYSLIP_STATUSES, lookOf } from './labels';
import { monthText, whoseEntry } from './texts';

interface PayslipDetailsProps {
  payslip: Payslip;
  /** Takes a line off a draft. */
  onRemove?: (line: PayslipLine) => void;
  isChanging?: boolean;
}

/** What a payslip says, for the direction and for its employee. */
export function PayslipDetails({ payslip, onRemove, isChanging }: PayslipDetailsProps) {
  const { t } = useTranslation();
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
        <Row label={t('hr.contracts.baseSalary')} amount={amount(baseSalary)} />
        {components.map((line) => (
          <Row key={line.id} label={lineText(line)} amount={signedAmount(line, currency)}>
            {onRemove ? (
              <RemoveLine line={line} disabled={isChanging} onPress={() => onRemove(line)} />
            ) : null}
          </Row>
        ))}
        <Row label={t('hr.payslips.gross')} amount={amount(grossSalary)} />
        <Row label={t('hr.payslips.deductions')} amount={amount(totalDeductions)} />
        <Row
          label={t('hr.payslips.net')}
          amount={amount(netSalary)}
          total={Number(netSalary) < 0 ? PROBLEM_TEXT : colors.ink[900]}
        />
      </View>
      <Text style={{ fontSize: 12, lineHeight: 18, color: colors.ink[500] }}>
        {t('hr.payslips.legal')}
      </Text>
    </View>
  );
}

const LINES = {
  EARNING: 'hr.payslips.earningLine',
  DEDUCTION: 'hr.payslips.deductionLine',
} as const satisfies Record<PayslipLineKind, string>;

/** « Prime (gain) »: what a line is for, and what it does to the pay. */
function lineText({ label, kind }: PayslipLine): string {
  const text: (typeof LINES)[PayslipLineKind] | undefined = LINES[kind];
  return text ? i18n.t(text, { label }) : `${label} (${kind})`;
}

/** « +100,000 TND » or « -50,125 TND », the sign where the language writes a minus. */
function signedAmount({ kind, amount }: PayslipLine, currency: string): string {
  const taken = formatAmount(-Number(amount), currency);
  return kind === 'DEDUCTION' ? taken : taken.replace('-', '+');
}

function PayslipHeading({ payslip }: { payslip: Payslip }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}>
          {whoseEntry(payslip)}
        </Text>
        <Text style={{ fontSize: 14, color: colors.ink[700] }}>
          {asTitle(monthText(payslip.period))}
        </Text>
      </View>
      <StatusChip {...lookOf(PAYSLIP_STATUSES, PAYSLIP_COLORS, payslip.status)} />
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
  const { t } = useTranslation();
  const label = t('common.remove');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t('common.labelled', { label, value: line.label })}
      hitSlop={8}
      style={{ alignSelf: 'flex-end', marginTop: 4, opacity: disabled ? 0.6 : 1 }}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: PROBLEM_TEXT }}>{label}</Text>
    </Pressable>
  );
}

const HISTORY = { fontSize: 13, lineHeight: 19, color: colors.ink[700] };

/** Where the payslip stands, with what was issued before it for the same month. */
function PayslipHistory({ payslip }: { payslip: Payslip }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const day = (instant: string) => formatDay(isoDateIn(timeZone, new Date(instant)));
  const { status, issuedAt, currency, cancelledVersions = [] } = payslip;
  const isCancelled = status === 'CANCELLED';
  const last = cancelledVersions.at(-1);
  const before = isCancelled ? cancelledVersions.slice(0, -1) : cancelledVersions;
  return (
    <>
      {status === 'ISSUED' && issuedAt ? (
        <Text style={HISTORY}>{t('hr.payslips.issuedOn', { day: day(issuedAt) })}</Text>
      ) : null}
      {isCancelled && last ? (
        <WrittenText style={HISTORY}>
          {t('hr.payslips.cancelledOn', { day: day(last.cancelledAt), reason: last.reason })}
        </WrittenText>
      ) : null}
      {before.map((version) => (
        <WrittenText key={version.cancelledAt} style={HISTORY}>
          {replacedText(version, day, currency)}
        </WrittenText>
      ))}
    </>
  );
}

function replacedText(
  { issuedAt, cancelledAt, reason, netSalary }: CancelledPayslip,
  day: (instant: string) => string,
  currency: string,
): string {
  const net = formatAmount(Number(netSalary), currency);
  const cancelled = { day: day(cancelledAt), net, reason };
  return issuedAt
    ? i18n.t('hr.payslips.replacesIssued', { ...cancelled, issued: day(issuedAt) })
    : i18n.t('hr.payslips.replaces', cancelled);
}
