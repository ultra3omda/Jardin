/** What the forms of the staff file refuse before the school has to. */
import { endProblem, leaveEndProblem, monthProblem } from '../form-checks';

const TODAY = '2026-12-23';
const TOO_FAR = "Ces dates sont trop loin d'aujourd'hui";

describe('the month of a payslip', () => {
  it.each(['2026-12', '2026-11', '2019-01'])('can be %s', (month) => {
    expect(monthProblem(month, TODAY)).toBeUndefined();
  });

  it('cannot be one that has not begun', () => {
    expect(monthProblem('2027-01', TODAY)).toContain("Ce mois n'a pas encore commencé.");
    expect(monthProblem('2027-01', '2027-01-01')).toBeUndefined();
  });

  it.each(['', '2026-13', '11/2026'])('cannot be read in « %s »', (month) => {
    expect(monthProblem(month, TODAY)).toBe('Indiquez le mois, par exemple 2026-12.');
  });
});

describe('the last day of a leave', () => {
  it('may be past, for an illness that is written afterwards', () => {
    expect(leaveEndProblem('2026-11-02', '2026-11-20', TODAY)).toBeUndefined();
  });

  it('is refused in a year typed wrong, and after a leave of more than a year', () => {
    expect(leaveEndProblem('2027-01-04', '2062-01-06', TODAY)).toContain(TOO_FAR);
    expect(leaveEndProblem('2027-01-04', '2028-01-05', TODAY)).toContain(TOO_FAR);
  });

  it('is first a day, then one that follows the first', () => {
    expect(leaveEndProblem('2027-01-04', '06/01/2027', TODAY)).toContain('Écrivez la date ainsi');
    expect(leaveEndProblem('2027-01-04', '2027-01-03', TODAY)).toContain('avant la date de début');
  });

  it('is not blamed for a first day that cannot be read', () => {
    expect(leaveEndProblem('', '2027-01-06', TODAY)).toBeUndefined();
  });
});

describe('the end of a contract', () => {
  it('is missing from one for a fixed term only', () => {
    expect(endProblem('2026-09-01', '', { isNeeded: true })).toContain('a une date de fin');
    expect(endProblem('2026-09-01', '', { isNeeded: false })).toBeUndefined();
  });

  it('is never before its start', () => {
    expect(endProblem('2026-09-01', '2026-08-31', { isNeeded: false })).toContain('avant');
  });
});
