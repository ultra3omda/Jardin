import type { LeaveRequest, LeaveStatus } from '@prisma/client';

import { fromDateColumn, writtenDay } from '../attendance/classroom/calendar-day';

/** A line in the notifications of somebody. */
export interface HrNotice {
  title: string;
  body: string;
  data: Record<string, string>;
}

type Leave = Pick<LeaveRequest, 'id' | 'startDate' | 'endDate'>;

function days({ startDate, endDate }: Leave): string {
  const [first, last] = [startDate, endDate].map((date) => writtenDay(fromDateColumn(date)));
  return first === last ? `du ${first}` : `du ${first} au ${last}`;
}

const about = ({ id }: Leave) => ({ leaveId: id });

export function leaveRequested(leave: Leave, employeeName: string): HrNotice {
  return {
    title: 'Demande de congé',
    body: `${employeeName}, ${days(leave)}.`,
    data: about(leave),
  };
}

export function leaveAnswered(leave: Leave, refusal: string | null): HrNotice {
  return refusal === null
    ? {
        title: 'Congé approuvé',
        body: `Votre congé ${days(leave)} est approuvé.`,
        data: about(leave),
      }
    : {
        title: 'Congé refusé',
        body: `Votre congé ${days(leave)} est refusé. Motif : ${refusal}`,
        data: about(leave),
      };
}

export function leaveCancelled(leave: Leave, statusBefore: LeaveStatus): HrNotice {
  const what = statusBefore === 'PENDING' ? 'votre demande de congé' : 'votre congé';
  return {
    title: 'Congé annulé',
    body: `La direction a annulé ${what} ${days(leave)}.`,
    data: about(leave),
  };
}
