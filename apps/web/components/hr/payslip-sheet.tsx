'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { WideTable } from '@/components/ui/wide-table';
import { WrittenText } from '@/components/ui/written-text';
import type { CancelledPayslip, Payslip, PayslipLine, PayslipLineKind } from '@/lib/api/hr';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import { PayslipChip } from './status-chips';

interface Props {
  payslip: Payslip;
  /** What can be done with a line, on its right. */
  lineAction?: (line: PayslipLine) => ReactNode;
}

/** What a payslip says, for the direction and for its employee. */
export function PayslipSheet({ payslip, lineAction }: Props) {
  const t = useTranslations('hr');
  const { day, money, number } = useFormats();
  const {
    partialMonth,
    salaryChange,
    hourlyPay,
    currency,
    components,
    baseSalary,
    grossSalary,
    totalDeductions,
    netSalary,
  } = payslip;
  const amount = (value: string) => money(value, currency);
  // Each language has its own place for the sign: the one it gives to a negative amount.
  const taken = (value: string) => money(-Number(value), currency);
  const added = (value: string) => taken(value).replace('-', '+');

  return (
    <div className="space-y-4">
      <PayslipState payslip={payslip} />
      {partialMonth && (
        <p className="text-sm">
          {t('payslips.partialMonth', {
            first: day(partialMonth.firstDay),
            last: day(partialMonth.lastDay),
          })}
        </p>
      )}
      {salaryChange && (
        <p className="text-sm">
          {t('payslips.salaryChange', {
            before: amount(salaryChange.before),
            after: amount(baseSalary),
            day: day(salaryChange.effectiveOn),
          })}
        </p>
      )}
      {hourlyPay && (
        <p className="text-sm">
          {t('payslips.hourlyPay', {
            rate: amount(hourlyPay.rate),
            hours: number(Number(hourlyPay.monthlyHours)),
            weekly: number(hourlyPay.weeklyHours),
          })}
        </p>
      )}
      <WideTable label={t('payslips.detail')}>
        <tbody>
          <Row label={t('contracts.baseSalary')} amount={amount(baseSalary)} />
          {components.map((line) => (
            <Row
              key={line.id}
              label={<LineName line={line} />}
              amount={(line.kind === 'DEDUCTION' ? taken : added)(line.amount)}
              action={lineAction?.(line)}
            />
          ))}
          <Row label={t('payslips.gross')} amount={amount(grossSalary)} />
          <Row label={t('payslips.deductions')} amount={amount(totalDeductions)} />
          <Row
            label={t('payslips.net')}
            amount={amount(netSalary)}
            tone={cn(NET, Number(netSalary) < 0 ? 'text-negative' : 'text-foreground')}
          />
        </tbody>
      </WideTable>
      <p className="text-sm text-muted-foreground">{t('payslips.legal')}</p>
    </div>
  );
}

const LINES = {
  EARNING: 'payslips.earningLine',
  DEDUCTION: 'payslips.deductionLine',
} as const satisfies Record<PayslipLineKind, string>;

/** What is left to pay stands out from the lines it is made of. */
const NET = 'bg-sunken font-semibold';

const light = (words: ReactNode) => <span className="text-muted-foreground">{words}</span>;

/** « Prime (gain) »: what a line is for, and what it does to the pay. */
function LineName({ line: { label, kind } }: { line: PayslipLine }) {
  const t = useTranslations('hr');
  const text: (typeof LINES)[PayslipLineKind] | undefined = LINES[kind];
  if (text) return t.rich(text, { label, light });
  // A kind that is newer than this page shows its code.
  return (
    <>
      {label} {light(`(${kind})`)}
    </>
  );
}

interface RowProps {
  label: ReactNode;
  amount: string;
  tone?: string;
  action?: ReactNode;
}

function Row({ label, amount, tone, action }: RowProps) {
  return (
    <tr className={cn('border-b border-hairline last:border-0', tone)}>
      <th scope="row" className="break-words px-4 py-2.5 text-start font-[inherit]">
        {label}
      </th>
      <td className="whitespace-nowrap px-4 py-2.5 text-end tabular-nums">{amount}</td>
      {action !== undefined && <td className="w-px px-2 py-1 text-end">{action}</td>}
    </tr>
  );
}

/** Where the payslip stands, with what was issued before it for the same month. */
function PayslipState({ payslip }: { payslip: Payslip }) {
  const t = useTranslations('hr');
  const { dayOf } = useFormats();
  const { status, issuedAt, currency, cancelledVersions = [] } = payslip;
  const isCancelled = status === 'CANCELLED';
  const last = cancelledVersions.at(-1);
  const before = isCancelled ? cancelledVersions.slice(0, -1) : cancelledVersions;

  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <PayslipChip status={status} />
        {status === 'ISSUED' && issuedAt && (
          <p>{t('payslips.issuedOn', { day: dayOf(issuedAt) })}</p>
        )}
        {isCancelled && last && (
          <WrittenText>
            {t('payslips.cancelledOn', { day: dayOf(last.cancelledAt), reason: last.reason })}
          </WrittenText>
        )}
      </div>
      {before.map((version) => (
        <Replaced key={version.cancelledAt} version={version} currency={currency} />
      ))}
    </div>
  );
}

function Replaced({ version, currency }: { version: CancelledPayslip; currency: string }) {
  const t = useTranslations('hr.payslips');
  const { dayOf, money } = useFormats();
  const { issuedAt, cancelledAt, reason, netSalary } = version;
  const replaced = { day: dayOf(cancelledAt), net: money(netSalary, currency), reason };
  return (
    <WrittenText className="text-muted-foreground">
      {issuedAt
        ? t('replacesIssued', { ...replaced, issued: dayOf(issuedAt) })
        : t('replaces', replaced)}
    </WrittenText>
  );
}
