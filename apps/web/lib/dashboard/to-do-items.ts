import type { ToDoItem } from '@/components/dashboard/to-do-panel';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { UserRole } from '@/lib/auth/types';

import { LATE_INVOICES } from './config';
import type { HomeWords } from './use-home-words';

/** What waits for someone today, the most urgent first. */
export function toDoItems(
  role: UserRole,
  overview: DashboardOverview,
  words: HomeWords,
): ToDoItem[] {
  const { t } = words;
  switch (role) {
    case 'SCHOOL_ADMIN': {
      const mark = { cta: t('toDo.mark'), ctaName: t('toDo.markAbsences') };
      return [
        ...lateInvoices(overview, words),
        ...absences(overview, words, mark),
        ...contractsDue(overview, words),
      ];
    }
    case 'STAFF':
      return absences(overview, words, { cta: t('toDo.view'), ctaName: t('toDo.viewAbsences') });
    case 'PARENT':
      return invoicesToPay(overview, words);
    default:
      return [];
  }
}

function lateInvoices(
  { overduePayments, overdueAmount }: DashboardOverview,
  { t, formats }: HomeWords,
): ToDoItem[] {
  if (!overduePayments) return [];
  return [
    {
      id: 'late-invoices',
      label: t('toDo.lateInvoices', { count: overduePayments }),
      detail: t('notes.toCollect', { amount: formats.money(overdueAmount ?? 0) }),
      href: LATE_INVOICES,
      cta: t('toDo.view'),
      ctaName: t('toDo.viewLateInvoices'),
      tone: 'danger',
    },
  ];
}

/** The trial periods and the terms that somebody has to decide about in time. */
function contractsDue({ contractsDue: count }: DashboardOverview, { t }: HomeWords): ToDoItem[] {
  if (!count) return [];
  return [
    {
      id: 'contracts-due',
      label: t('toDo.contractsDue', { count }),
      detail: t('toDo.contractsDueText'),
      href: '/hr?tab=contracts',
      cta: t('toDo.view'),
      ctaName: t('toDo.viewContractsDue'),
      tone: 'info',
    },
  ];
}

function invoicesToPay(
  { pendingPayments, amountDue, overduePayments }: DashboardOverview,
  { t, formats }: HomeWords,
): ToDoItem[] {
  if (!pendingPayments) return [];
  const amount = formats.money(amountDue ?? 0);
  return [
    {
      id: 'invoices-to-pay',
      label: t('toDo.invoicesToPay', { count: pendingPayments }),
      detail: overduePayments ? t('toDo.amountLate', { amount, count: overduePayments }) : amount,
      href: '/payments',
      cta: t('toDo.view'),
      ctaName: t('toDo.viewInvoicesToPay'),
      tone: overduePayments ? 'danger' : 'warn',
    },
  ];
}

/** Only once the register is called: before, nobody is known to be missing. */
function absences(
  { attendanceTaken, todayAttendance: { absent, late } }: DashboardOverview,
  { t }: HomeWords,
  open: Pick<ToDoItem, 'cta' | 'ctaName'>,
): ToDoItem[] {
  const count = (absent ?? 0) + (late ?? 0);
  if (!attendanceTaken || count === 0) return [];
  return [
    {
      id: 'absences',
      label: t('toDo.absences', { count }),
      href: '/absences',
      ...open,
      tone: 'warn',
    },
  ];
}
