import { DEFAULT_TIME_ZONE } from '@ecole-saas/shared';
import type { Sex } from '@prisma/client';

import { attachPayments } from './attach-payments';
import { checkExport } from './export-checks';
import type { EducakidsExport, ExportedPupil } from './export-files';
import { groupBy } from '../../common/group-by';
import type { ImportYear } from './import-year';
import type { PupilCandidate } from './match-pupil';
import { checkPaymentFile, sumOf } from './payment-checks';
import type { PaymentFile, PaymentMethod, PaymentRow } from './payment-rows';
import { type FamiliesPlan, planFamilies } from './plan-families';
import { type GroupsPlan, parseGroupLabel, planGroups } from './plan-groups';
import { type PaymentsPlan, planPayments } from './plan-payments';
import { planPupils, type PupilsPlan } from './plan-pupils';
import { planTeachers, type TeachersPlan } from './plan-teachers';
import { fileRef, pupilRef, type Remark, remarksOn } from './remarks';
import type { KnownPupil, SchoolSnapshot } from './school-snapshot';

export interface PlanContext {
  year: ImportYear;
  /** The spreadsheets of payments, read. */
  files: readonly PaymentFile[];
  /** The day EducaKids was read. */
  today: string;
  timeZone: string;
  defaultSex: Sex | null;
  newId: () => string;
}

interface Sum {
  count: number;
  millimes: number;
}

/** Where the money of a spreadsheet goes. */
export interface PaymentSums {
  method: PaymentMethod;
  read: Sum;
  created: Sum;
  unmatched: Sum;
  /** Already in Klasso, and completed. */
  repaired: number;
}

/** Everything an import will write, and everything somebody has to know about it. */
export interface ImportPlan {
  year: ImportYear;
  groups: GroupsPlan;
  pupils: PupilsPlan;
  families: FamiliesPlan;
  teachers: TeachersPlan;
  payments: PaymentsPlan;
  sums: PaymentSums[];
  remarks: Remark[];
}

/**
 * Decides without writing anything. The simulation and the import run this same
 * code on the same data: what the first one announces is what the second one does.
 */
export function buildPlan(
  content: EducakidsExport,
  school: SchoolSnapshot,
  context: PlanContext,
): ImportPlan {
  const { year, files, today, newId } = context;
  const { schoolYear } = year;
  const rows = files.flatMap((file) => file.rows);

  const groups = planGroups(content.pupils, school, newId);
  const pupils = planPupils({
    rows: content.pupils,
    paymentNames: rows.map(({ name }) => name),
    pupils: school.pupils,
    classOf: groups.classOf,
    schoolYear,
    today,
    defaultSex: context.defaultSex,
    newId,
  });
  const families = planFamilies(pupils.pupils, school, newId);
  const teachers = planTeachers(content.teachers, school, newId);

  const candidates = candidatesOf(content.pupils, pupils, school.pupils);
  const { attached, unmatched, remarks } = attachPayments(rows, candidates, school.payments);
  const payments = planPayments({ attached, files, known: school.payments, today, newId });

  return {
    year,
    groups,
    pupils,
    families,
    teachers,
    payments,
    sums: files.map((file) => sumsOf(file.method, rows, unmatched, payments)),
    remarks: [
      ...checkExport(content),
      ...groups.remarks,
      ...pupils.remarks,
      ...families.remarks,
      ...teachers.remarks,
      ...remarks,
      ...files.flatMap(checkPaymentFile),
      ...payments.remarks,
      ...remarksOnTheSchool(context),
    ],
  };
}

/**
 * Whom a payment can be for: the pupils of the export, one who is in two groups
 * counting once, then those EducaKids no longer lists. A child who left had paid:
 * the school finds their payments again by opening them a file.
 */
function candidatesOf(
  rows: readonly ExportedPupil[],
  { pupils }: PupilsPlan,
  known: readonly KnownPupil[],
): PupilCandidate[] {
  const files = new Map(pupils.map(({ ekId, id }) => [ekId, id]));
  const planned = new Set(files.values());
  const byNumber = groupBy(rows, ({ ekId }) => ekId);
  return [
    ...[...byNumber].flatMap(([ekId, [first]]) => {
      if (ekId === null || !first) return [];
      const { level, name: className } = parseGroupLabel(first.groupLabel);
      const pupilId = files.get(ekId) ?? null;
      const ref = pupilRef(ekId);
      return [{ ref, pupilId, name: first.name, level, className, isSpare: false }];
    }),
    ...known
      .filter(({ id }) => !planned.has(id))
      .map(({ id, ekId, firstName, lastName, hasLeft }) => ({
        ref: fileRef({ ekId, id }),
        pupilId: id,
        name: `${lastName} ${firstName}`,
        level: '',
        className: '',
        isSpare: ekId === null && hasLeft,
      })),
  ];
}

function sumsOf(
  method: PaymentMethod,
  rows: readonly PaymentRow[],
  unmatched: readonly PaymentRow[],
  payments: PaymentsPlan,
): PaymentSums {
  const sum = (some: readonly { millimes: number }[]) => ({
    count: some.length,
    millimes: sumOf(some),
  });
  return {
    method,
    read: sum(rows.filter((row) => row.method === method)),
    created: sum(payments.create.filter(({ settlement }) => settlement.method === method)),
    unmatched: sum(unmatched.filter((row) => row.method === method)),
    repaired: payments.repair.filter((repair) => repair.method === method).length,
  };
}

function remarksOnTheSchool({ timeZone, year }: PlanContext): Remark[] {
  return [
    ...remarksOn('time-zone', timeZone === DEFAULT_TIME_ZONE ? [] : [timeZone]),
    ...remarksOn('other-year', year.isUnusual ? [year.schoolYear] : []),
  ];
}
