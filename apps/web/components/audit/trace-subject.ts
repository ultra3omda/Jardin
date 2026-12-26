import type { Trace, Words } from './describe-trace';
import { textFor } from './journal-texts';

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
  'supplierId',
];

/** What it is called when no id has a name. */
const CALLED = ['title', 'name', 'invoiceNumber', 'category', 'email'];

export interface TraceSubject {
  text: string;
  href?: string;
}

/** Who or what an action was about; null when its trace gives no name. */
export function subjectOf(
  { details: said, listLengths }: Trace,
  { names, t, formats }: Words,
): TraceSubject | null {
  const chosen = chosenPupils(said);
  if (chosen.length > 1) {
    return { text: t('pupils', { count: listLengths.studentIds ?? chosen.length }) };
  }
  const details: Trace['details'] = chosen.length === 1 ? { ...said, studentId: chosen[0] } : said;
  const key = NAMED_BY.find((candidate) => names[textAt(details, candidate)]);
  if (key) {
    const id = textAt(details, key);
    return { text: names[id], ...(key === 'studentId' && { href: `/students/${id}` }) };
  }
  const pupils = details.count ?? details.rowCount;
  if (typeof pupils === 'number') return { text: t('pupils', { count: pupils }) };
  const day = textAt(details, 'date');
  const text =
    textFor('words', `entity_${textAt(details, 'entity')}`, t) ??
    CALLED.map((candidate) => textAt(details, candidate)).find(Boolean) ??
    // The menu of a day has no name but its day.
    (day && formats.longDay(day));
  return text ? { text } : null;
}

/** Those who were chosen in a class or a level: its name alone would say that it was all of it. */
const chosenPupils = ({ studentIds, classId, level }: Trace['details']): unknown[] =>
  (classId || level) && Array.isArray(studentIds) ? studentIds : [];

const textAt = (details: Record<string, unknown>, key: string): string => {
  const value = details[key];
  return typeof value === 'string' ? value : '';
};
