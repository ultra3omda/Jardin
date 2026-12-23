import { DEFAULT_TIME_ZONE } from '@ecole-saas/shared';
import type { Sex } from '@prisma/client';

import { attachPayments } from './attach-payments';
import { checkExport } from './export-checks';
import type { EducakidsExport, ExportedPupil } from './export-files';
import type { ImportYear } from './import-year';
import type { PupilCandidate } from './match-pupil';
import { checkPaymentFile, sumOf } from './payment-checks';
import { type PaymentMethod, type PaymentRow, readPaymentRows } from './payment-rows';
import { type FamiliesPlan, planFamilies } from './plan-families';
import { type GroupsPlan, parseGroupLabel, planGroups } from './plan-groups';
import { type PaymentsPlan, planPayments } from './plan-payments';
import { planPupils, type PupilsPlan } from './plan-pupils';
import { planTeachers, type TeachersPlan } from './plan-teachers';
import { type Remark, remarksOn } from './remarks';
import type { KnownPupil, SchoolSnapshot } from './school-snapshot';

export interface PlanContext {
  year: ImportYear;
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
  const { year, today, newId } = context;
  const { schoolYear } = year;
  const files = [
    readPaymentRows('cash', content.cash, today),
    readPaymentRows('cheque', content.cheques, today),
  ];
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

  const formers = formerPupils(school.pupils, pupils);
  const fileOf = new Map([...pupils.pupils, ...formers].map(({ ekId, id }) => [ekId, id]));
  const { attached, unmatched, remarks } = attachPayments(
    rows,
    candidatesOf(content.pupils, formers),
    (ekId) => fileOf.get(ekId),
  );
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

/** The pupils of an earlier import that EducaKids no longer lists. */
function formerPupils(
  known: readonly KnownPupil[],
  { pupils }: PupilsPlan,
): (KnownPupil & { ekId: string })[] {
  const listed = new Set(pupils.map(({ id }) => id));
  return known.filter(
    (pupil): pupil is KnownPupil & { ekId: string } => pupil.ekId !== null && !listed.has(pupil.id),
  );
}

/** Whom a payment can be for. A pupil who is in two groups is one pupil. */
function candidatesOf(
  rows: readonly ExportedPupil[],
  formers: readonly (KnownPupil & { ekId: string })[],
): PupilCandidate[] {
  const listed = rows.filter(
    ({ ekId }, index) => ekId !== null && rows.findIndex((row) => row.ekId === ekId) === index,
  );
  return [
    ...listed.map(({ ekId, name, groupLabel }) => {
      const group = parseGroupLabel(groupLabel);
      return { ekId: ekId ?? '', name, level: group.level, className: group.name };
    }),
    ...formers.map(({ ekId, firstName, lastName }) => ({
      ekId,
      name: `${lastName} ${firstName}`,
      level: '',
      className: '',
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
