import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

/** What families owe and is late, for the direction. Mirrors apps/api/src/billing/fees. */
const UNPAID = '/api/billing/unpaid';

/** As many as the API gives at once, the oldest first. */
export const MOST_UNPAID = 1000;

export interface UnpaidInstalment {
  installmentId: string;
  studentId: string;
  studentName: string;
  /** Out of the school, but still owing. */
  studentLeft: boolean;
  className: string | null;
  /** The one of the fee: the same fee comes back every year. */
  schoolYear: string;
  feeName: string;
  label: string;
  dueDate: string;
  /** What is left to pay. */
  amount: number;
  /** The instalment as a whole: more than what is left once a part is paid. */
  installmentAmount: number;
  /** Its day has passed at the school: only then are the parents reminded of it. */
  overdue: boolean;
  /** Only what is on an invoice can be paid. */
  invoiceId: string | null;
}

export interface InvoicedInstalments {
  invoices: number;
  /** Invoiced, paid or taken back by somebody else meanwhile. */
  skipped: number;
}

export interface NamedPupil {
  id: string;
  name: string;
}

/** Counted in pupils: their parents get one message, however many instalments are late. */
export interface Reminders {
  sent: number;
  /** Among them, those whose parents left no phone number: no SMS. */
  withoutPhone: number;
  /** Whose parents get no SMS, mail or push: they are not counted as reminded. */
  outOfReach: NamedPupil[];
  /** No parent of theirs has an account: there is nobody to write to. */
  withoutParent: NamedPupil[];
  skipped: Record<'recentlyReminded' | 'notDue' | 'left', number>;
}

const readUnpaid = (query = '') => fetchApi<UnpaidInstalment[]>(`${UNPAID}${query}`);

async function readUnpaidOf(studentId: string): Promise<UnpaidInstalment[]> {
  const query = `?studentId=${encodeURIComponent(studentId)}`;
  const parts = await Promise.all([readUnpaid(query), readUnpaid(`${query}&when=upcoming`)]);
  return parts.flat();
}

/**
 * What everybody owes and is late or, for one pupil, what is still to come as well. Asked only for
 * the direction: the API refuses everybody else.
 */
export function useUnpaid(role: string | undefined, studentId = '') {
  return useQuery({
    queryKey: ['billing', 'unpaid', studentId],
    queryFn: () => (studentId ? readUnpaidOf(studentId) : readUnpaid()),
    enabled: role === 'SCHOOL_ADMIN',
    staleTime: LIVE_DATA_STALE_MS,
  });
}

const send = <Answer>(action: 'invoice' | 'remind', installmentIds: string[]): Promise<Answer> =>
  fetchApi<Answer>(`${UNPAID}/${action}`, {
    method: 'POST',
    body: JSON.stringify({ installmentIds }),
  });

/** One invoice for all that a pupil owes for one day, with a line for each instalment. */
export const invoiceInstalments = (installmentIds: string[]): Promise<InvoicedInstalments> =>
  send('invoice', installmentIds);

/** The messages leave after the answer, which tells who they are for. */
export const remindParents = (installmentIds: string[]): Promise<Reminders> =>
  send('remind', installmentIds);
