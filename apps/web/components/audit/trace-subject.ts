import { countStudents } from '@/lib/school/count-students';

import type { Trace, Words } from './describe-trace';
import { CODES_OF } from './detail-names';

/** The ids that say it best, the most precise first. */
const NAMED_BY = [
  'studentId',
  'accountId',
  'employeeId',
  'parentUserId',
  'evaluationId',
  'classId',
  'subjectId',
  'gradePeriodId',
];

export interface TraceSubject {
  text: string;
  href?: string;
}

/** Who or what an action was about; null when its trace gives no name. */
export function subjectOf({ details }: Trace, { names, terms }: Words): TraceSubject | null {
  const key = NAMED_BY.find((candidate) => names[textAt(details, candidate)]);
  if (key) {
    const id = textAt(details, key);
    return { text: names[id], ...(key === 'studentId' && { href: `/students/${id}` }) };
  }
  const pupils = details.count ?? details.rowCount;
  if (typeof pupils === 'number') return { text: countStudents(pupils, terms) };
  const text =
    CODES_OF.entity[textAt(details, 'entity')] ??
    ['title', 'name', 'email'].map((candidate) => textAt(details, candidate)).find(Boolean);
  return text ? { text } : null;
}

const textAt = (details: Record<string, unknown>, key: string): string => {
  const value = details[key];
  return typeof value === 'string' ? value : '';
};
