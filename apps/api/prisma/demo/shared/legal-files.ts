/** What the law asks of the team and of the school as an employer. Every number here is nobody's. */
import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import type { DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

export interface LegalFilePlan {
  /** Account of the employee. */
  key: string;
  jobTitle: string;
  category: string;
  /** School years before this one. */
  yearsHere: number;
  /** Children of somebody who is head of their family. */
  children?: number;
  /** Hired not long ago: the school still waits for a card and an account. */
  awaitsPapers?: boolean;
}

/** The code of no bank in Tunisia, then its branch. */
const NO_BANK = '99001';
const ACCOUNT_DIGITS = 13;
const RIB_DIVISOR = 97n;
const KEY_ROOM = 100n;

/** An account that could be written, in a bank that does not exist: its key is the right one. */
function accountNumber(line: number): string {
  const digits = `${NO_BANK}${String(line).padStart(ACCOUNT_DIGITS, '0')}`;
  const key = RIB_DIVISOR - ((BigInt(digits) * KEY_ROOM) % RIB_DIVISOR);
  return `${digits}${String(key).padStart(2, '0')}`;
}

/** Eight digits that start with zeros: no card was ever given such a number. */
const cardNumber = (line: number): string => String(line).padStart(8, '0');

export function legalFileRows(school: DemoSchool, team: LegalFilePlan[]): SchoolRows {
  return {
    EmployeeFile: team.map((employee, i) => fileRow(school, employee, i + 1)),
    EmployerProfile: [
      {
        id: school.rowId('employer'),
        legalName: 'Société de la Démonstration SARL',
        cnssNumber: `${cardNumber(0)}00`,
        cnssOperationCode: '0000',
        workAccidentRate: 50,
        weeklyHours: 40,
        owesTrainingTax: true,
        owesHousingFund: true,
        payDay: 28,
      },
    ],
  };
}

function fileRow(
  school: DemoSchool,
  { key, jobTitle, category, yearsHere, children = 0, awaitsPapers }: LegalFilePlan,
  line: number,
): RowOf<'EmployeeFile'> {
  const firstYear = Number(school.clock.schoolYear.split('-')[0]);
  return {
    id: school.rowId('legal-file', key),
    userId: school.accountId(key),
    jobTitle,
    category,
    hireDate: toDateColumn(`${firstYear - yearsHere}-09-01`),
    isHeadOfFamily: children > 0,
    dependentChildren: children,
    paymentMode: 'TRANSFER',
    ...(awaitsPapers
      ? {}
      : {
          idCardNumber: cardNumber(line),
          cnssNumber: `${cardNumber(line)}00`,
          rib: accountNumber(line),
        }),
  };
}
