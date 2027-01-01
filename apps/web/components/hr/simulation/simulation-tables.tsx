'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { WideTable } from '@/components/ui/wide-table';
import type { PaySimulation, SimulatedCharge } from '@/lib/api/pay-simulation';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import { baseOf, isKnownLine } from './line-names';

const RATE_UNIT = 10_000;
const PERCENT = { style: 'percent', maximumFractionDigits: 2 } as const;

interface Props {
  result: PaySimulation;
}

/** From the gross to what is paid. */
export function PayTable({ result: { lines, gross, deductions, net } }: Props) {
  const t = useTranslations('paySimulation');
  const tPayslips = useTranslations('hr.payslips');
  const { money } = useFormats();
  const taken = (amount: string) => money(-Number(amount));
  return (
    <WideTable label={t('tables.pay')}>
      <tbody>
        {lines
          .filter(({ kind }) => kind === 'EARNING')
          .map((line) => (
            <Row key={line.code} name={<Name of={line} />} amount={money(line.amount)} />
          ))}
        <Row name={tPayslips('gross')} amount={money(gross)} isTotal />
        {lines
          .filter(({ kind }) => kind === 'DEDUCTION')
          .map((line) => (
            <Row
              key={line.code}
              name={<Name of={line} />}
              how={<How of={line} />}
              amount={taken(line.amount)}
            />
          ))}
        <Row name={tPayslips('deductions')} amount={taken(deductions)} isTotal />
        <Row name={tPayslips('net')} amount={money(net)} isTotal isResult />
      </tbody>
    </WideTable>
  );
}

/** What the school pays besides, and what the month costs it in all. */
export function EmployerTable({ result: { employerLines, gross, employerCost } }: Props) {
  const t = useTranslations('paySimulation');
  const tPayslips = useTranslations('hr.payslips');
  const { money } = useFormats();
  return (
    <section className="space-y-2">
      <h3 className="font-semibold text-foreground">{t('tables.employer')}</h3>
      <WideTable label={t('tables.employer')}>
        <tbody>
          <Row name={tPayslips('gross')} amount={money(gross)} />
          {employerLines.map((line) => (
            <Row
              key={line.code}
              name={<Name of={line} />}
              how={<How of={line} />}
              amount={money(line.amount)}
            />
          ))}
          <Row name={t('totalCost')} amount={money(employerCost)} isTotal isResult />
        </tbody>
      </WideTable>
    </section>
  );
}

function Name({ of: { code } }: { of: SimulatedCharge }) {
  const t = useTranslations('paySimulation.lines');
  return <>{isKnownLine(code) ? t(code) : code}</>;
}

/** « 9,18 % de 2 000,000 DT »: what the accountant checks. */
function How({ of: { code, base, rate } }: { of: SimulatedCharge }) {
  const t = useTranslations('paySimulation.how');
  const { money, number } = useFormats();
  const amount = money(base);
  if (rate === null) return <>{t(baseOf(code), { amount })}</>;
  const percent = number(rate / RATE_UNIT, PERCENT);
  return <>{t(baseOf(code) === 'year' ? 'rateOfYear' : 'rate', { rate: percent, amount })}</>;
}

interface RowProps {
  name: ReactNode;
  how?: ReactNode;
  amount: string;
  isTotal?: boolean;
  /** What the table is read for. */
  isResult?: boolean;
}

function Row({ name, how, amount, isTotal, isResult }: RowProps) {
  return (
    <tr
      className={cn(
        'border-b border-hairline last:border-0',
        isTotal && 'font-semibold',
        isResult && 'bg-sunken',
      )}
    >
      <th
        scope="row"
        className={cn('break-words px-4 py-2.5 text-start', !isTotal && 'font-normal')}
      >
        {name}
        {how && <span className="block text-sm text-muted-foreground">{how}</span>}
      </th>
      <td className="whitespace-nowrap px-4 py-2.5 text-end align-top tabular-nums">{amount}</td>
    </tr>
  );
}
