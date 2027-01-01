import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { RADIUS_PX, isoDateIn } from '@ecole-saas/shared';
import { Card, StatusChip, Tap, Text, semantic } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { Written } from '@/components/ui/written';
import type { CancelledPayslip, Payslip, PayslipLine, PayslipLineKind } from '@/lib/api/hr';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import i18n, { currentIntlLocale } from '@/lib/i18n';
import { asTitle } from '@/lib/i18n/punctuation';
import { formatAmount, signedAmount } from '@/lib/school/money';
import { PAYSLIP_STATUSES, lookOf } from './labels';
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
      <DaysCovered {...payslip} />
      <SalaryChanged {...payslip} />
      <PaidByTheHour {...payslip} />
      <Card style={{ paddingVertical: 0 }}>
        <Row label={t('hr.contracts.baseSalary')} amount={amount(baseSalary)} />
        {components.map((line) => (
          <Row
            key={line.id}
            label={lineText(line)}
            amount={signedAmount(Number(line.amount), line.kind !== 'DEDUCTION', currency)}
          >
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
          total={Number(netSalary) < 0 ? 'negative' : 'default'}
        />
      </Card>
      <Text variant="hint" tone="muted">
        {t('hr.payslips.legal')}
      </Text>
    </View>
  );
}

/** The pay of a month starts from the salary of a full one: said when the contract is shorter. */
function DaysCovered({ partialMonth }: Pick<Payslip, 'partialMonth'>) {
  const { t } = useTranslation();
  if (!partialMonth) return null;
  const [first, last] = [formatDay(partialMonth.firstDay), formatDay(partialMonth.lastDay)];
  return <Notice tone="info" text={t('hr.payslips.partialMonth', { first, last })} />;
}

/** The whole month is paid from the new salary: said when it changed during it. */
function SalaryChanged({
  salaryChange,
  baseSalary,
  currency,
}: Pick<Payslip, 'salaryChange' | 'baseSalary' | 'currency'>) {
  const { t } = useTranslation();
  if (!salaryChange) return null;
  const [before, after] = [salaryChange.before, baseSalary].map((text) =>
    formatAmount(Number(text), currency),
  );
  const day = formatDay(salaryChange.effectiveOn);
  return <Notice tone="info" text={t('hr.payslips.salaryChange', { before, after, day })} />;
}

/** The hours really done are not known: what the month was worked out from is said. */
function PaidByTheHour({ hourlyPay, currency }: Pick<Payslip, 'hourlyPay' | 'currency'>) {
  const { t } = useTranslation();
  if (!hourlyPay) return null;
  const { rate, monthlyHours, weeklyHours } = hourlyPay;
  const text = t('hr.payslips.hourlyPay', {
    rate: formatAmount(Number(rate), currency),
    hours: Number(monthlyHours).toLocaleString(currentIntlLocale()),
    weekly: weeklyHours.toLocaleString(currentIntlLocale()),
  });
  return <Notice tone="info" text={text} />;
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

function PayslipHeading({ payslip }: { payslip: Payslip }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle">{whoseEntry(payslip)}</Text>
        <Text variant="hint" tone="muted">
          {asTitle(monthText(payslip.period))}
        </Text>
      </View>
      <StatusChip {...lookOf(PAYSLIP_STATUSES, 'payslip', payslip.status)} />
    </View>
  );
}

interface RowProps {
  label: string;
  amount: string;
  /** The last row, the one that is paid: in ink, or as what needs an action when it is negative. */
  total?: 'default' | 'negative';
  children?: ReactNode;
}

function Row({ label, amount, total, children }: RowProps) {
  const variant = total ? 'cardTitle' : 'body';
  return (
    <View
      style={{
        borderBottomWidth: total ? 0 : 1,
        borderBottomColor: semantic.hairline,
        paddingVertical: 12,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Text variant={variant} tone={total} style={{ flex: 1 }}>
          {label}
        </Text>
        <Text variant={variant} tone={total}>
          {amount}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** At the end of its row, under the amount it takes off; its words end where the amount does. */
const REMOVE_PLACE: ViewStyle = {
  alignSelf: 'flex-end',
  justifyContent: 'center',
  paddingHorizontal: 8,
  marginEnd: -8,
  borderRadius: RADIUS_PX.control,
};

interface RemoveLineProps {
  line: PayslipLine;
  disabled?: boolean;
  onPress: () => void;
}

function RemoveLine({ line, disabled, onPress }: RemoveLineProps) {
  const { t } = useTranslation();
  const label = t('common.remove');
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={t('common.labelled', { label, value: line.label })}
      tint="sunken"
      style={REMOVE_PLACE}
    >
      <Text variant="hintStrong" tone={disabled ? 'disabled' : 'negative'}>
        {label}
      </Text>
    </Tap>
  );
}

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
        <Text variant="hint">{t('hr.payslips.issuedOn', { day: day(issuedAt) })}</Text>
      ) : null}
      {isCancelled && last ? (
        <Written variant="hint">
          {t('hr.payslips.cancelledOn', { day: day(last.cancelledAt), reason: last.reason })}
        </Written>
      ) : null}
      {before.map((version) => (
        <Written key={version.cancelledAt} variant="hint">
          {replacedText(version, day, currency)}
        </Written>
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
