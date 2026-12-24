'use client';

import type { ReactNode } from 'react';

import type { CancelledPayslip, Payslip, PayslipLine } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { formatEventDay } from '@/lib/ui/format-day';
import { formatMoney } from '@/lib/ui/format-money';
import { cn } from '@/lib/utils';

import { PAYSLIP_STATUSES } from './labels';
import { LEGAL_NOTICE } from './payslip-text';
import { StatusPill } from './status-pill';

interface Props {
  payslip: Payslip;
  /** What can be done with a line, on its right. */
  lineAction?: (line: PayslipLine) => ReactNode;
}

/** What a payslip says, for the direction and for its employee. */
export function PayslipSheet({ payslip, lineAction }: Props) {
  const { currency, components, baseSalary, grossSalary, totalDeductions, netSalary } = payslip;
  const amount = (value: string) => formatMoney(value, currency);

  return (
    <div className="space-y-4">
      <PayslipState payslip={payslip} />
      <div className="overflow-x-auto rounded-lg border">
        <table aria-label="Détail de la fiche de paie" className="w-full text-sm">
          <tbody>
            <Row label="Salaire de base" amount={amount(baseSalary)} />
            {components.map((line) => {
              const isDeduction = line.kind === 'DEDUCTION';
              return (
                <Row
                  key={line.id}
                  label={line.label}
                  kind={isDeduction ? 'retenue' : 'gain'}
                  amount={`${isDeduction ? '−' : '+'} ${amount(line.amount)}`}
                  action={lineAction?.(line)}
                />
              );
            })}
            <Row label="Brut" amount={amount(grossSalary)} />
            <Row label="Retenues" amount={amount(totalDeductions)} />
            <Row
              label="Net à payer"
              amount={amount(netSalary)}
              tone={
                Number(netSalary) < 0 ? 'font-bold text-destructive' : 'font-bold text-navy-900'
              }
            />
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-500">{LEGAL_NOTICE}</p>
    </div>
  );
}

interface RowProps {
  label: string;
  kind?: string;
  amount: string;
  tone?: string;
  action?: ReactNode;
}

function Row({ label, kind, amount, tone, action }: RowProps) {
  return (
    <tr className={cn('border-b last:border-0', tone)}>
      <th scope="row" className="break-words px-3 py-2 text-start font-[inherit]">
        {label}
        {kind && <span className="text-xs text-muted-foreground">{` (${kind})`}</span>}
      </th>
      <td className="whitespace-nowrap px-3 py-2 text-end">{amount}</td>
      {action !== undefined && <td className="w-px px-3 py-2 text-end">{action}</td>}
    </tr>
  );
}

/** Where the payslip stands, with what was issued before it for the same month. */
function PayslipState({ payslip }: { payslip: Payslip }) {
  const timeZone = useAuthStore((s) => s.tenant?.timezone);
  const day = (instant: string) => formatEventDay(instant, timeZone);
  const { status, issuedAt, cancelledVersions = [] } = payslip;
  const isCancelled = status === 'CANCELLED';
  const last = cancelledVersions.at(-1);
  const before = isCancelled ? cancelledVersions.slice(0, -1) : cancelledVersions;

  return (
    <div className="space-y-1 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <StatusPill {...PAYSLIP_STATUSES[status]} />
        {status === 'ISSUED' && issuedAt && <span>{`Émise le ${day(issuedAt)}`}</span>}
        {isCancelled && last && (
          <span>{`Annulée le ${day(last.cancelledAt)}. Motif : ${last.reason}`}</span>
        )}
      </p>
      {before.map((version) => (
        <p key={version.cancelledAt} className="text-ink-500">
          {replacedText(version, day, payslip.currency)}
        </p>
      ))}
    </div>
  );
}

function replacedText(
  { issuedAt, cancelledAt, reason, netSalary }: CancelledPayslip,
  day: (instant: string) => string,
  currency: string,
): string {
  const issued = issuedAt ? ` émise le ${day(issuedAt)}` : '';
  const net = formatMoney(netSalary, currency);
  return `Remplace la fiche${issued}, annulée le ${day(cancelledAt)} (net ${net}). Motif : ${reason}`;
}
