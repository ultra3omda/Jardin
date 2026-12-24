import { UserX, Wallet } from 'lucide-react';

import type { ToDoItem } from '@/components/dashboard/to-do-panel';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { UserRole } from '@/lib/auth/types';
import { formatMoney } from '@/lib/ui/format-money';

import { LATE_INVOICES } from './config';

/** What waits for someone today, the most urgent first. */
export function toDoItems(role: UserRole, overview: DashboardOverview): ToDoItem[] {
  switch (role) {
    case 'SCHOOL_ADMIN':
      return [...lateInvoices(overview), ...absences(overview, 'Pointer')];
    case 'STAFF':
      return absences(overview, 'Voir');
    case 'PARENT':
      return invoicesToPay(overview);
    default:
      return [];
  }
}

function lateInvoices({ overduePayments, overdueAmount }: DashboardOverview): ToDoItem[] {
  if (!overduePayments) return [];
  return [
    {
      id: 'late-invoices',
      icon: Wallet,
      value: String(overduePayments),
      label: overduePayments > 1 ? 'factures en retard' : 'facture en retard',
      detail: `${formatMoney(overdueAmount ?? 0)} à recouvrer`,
      href: LATE_INVOICES,
      cta: 'Voir',
      tone: 'danger',
    },
  ];
}

function invoicesToPay({
  pendingPayments,
  amountDue,
  overduePayments,
}: DashboardOverview): ToDoItem[] {
  if (!pendingPayments) return [];
  return [
    {
      id: 'invoices-to-pay',
      icon: Wallet,
      value: String(pendingPayments),
      label: pendingPayments > 1 ? 'factures à régler' : 'facture à régler',
      detail: `${formatMoney(amountDue ?? 0)}${overduePayments ? `, dont ${overduePayments} en retard` : ''}`,
      href: '/payments',
      cta: 'Voir',
      tone: overduePayments ? 'danger' : 'warn',
    },
  ];
}

/** Only once the register is called: before, nobody is known to be missing. */
function absences(
  { attendanceTaken, todayAttendance: { absent, late } }: DashboardOverview,
  cta: string,
): ToDoItem[] {
  const count = (absent ?? 0) + (late ?? 0);
  if (!attendanceTaken || count === 0) return [];
  return [
    {
      id: 'absences',
      icon: UserX,
      value: String(count),
      label: `${count > 1 ? 'absences ou retards' : 'absence ou retard'} aujourd’hui`,
      href: '/absences',
      cta,
      tone: 'warn',
    },
  ];
}
