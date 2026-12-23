import { Prisma } from '@prisma/client';

import { addDays, clockAt, instantAt } from '../../prisma/demo/demo-clock';
import { describeSchool, type DemoSchool } from '../../prisma/demo/demo-school';
import { personasOf } from '../../prisma/demo/open-school';
import { planOf, schoolRows } from '../../prisma/demo/school-content';
import type { RowOf, SchoolRows } from '../../prisma/demo/school-rows';
import { DEMO_TENANT_MAP, type DemoSchoolSlug } from '../../src/demo-login/demo-login.tenants';
import { TABLES } from './schema';

/** The hour the demo is written again: the day of the school has not begun. */
const NIGHT = '03:30';

export const PRICE_PER_PUPIL = 59;

export interface WrittenSchool {
  school: DemoSchool;
  rows: SchoolRows;
  /** The rows of a table, none being an answer too. */
  of<M extends Prisma.ModelName>(table: M): RowOf<M>[];
}

const written = new Map<string, WrittenSchool>();

/** A demo school as it is written in the night before that day begins. Not to be changed. */
export function demoSchoolOn(slug: DemoSchoolSlug, day: string): WrittenSchool {
  const key = `${slug} ${day}`;
  const known = written.get(key) ?? writeSchool(slug, day);
  written.set(key, known);
  return known;
}

function writeSchool(slug: DemoSchoolSlug, day: string): WrittenSchool {
  const { name } = DEMO_TENANT_MAP[slug];
  const clock = clockAt(instantAt(day, NIGHT));
  const school = describeSchool({ id: `tenant_${slug}`, slug, name, clock, plan: planOf(slug) });
  const rows = schoolRows(school, {
    plan: { id: 'plan', price: new Prisma.Decimal(PRICE_PER_PUPIL) },
    passwordHash: 'unused',
  });
  return { school, rows, of: (table) => (rows[table] ?? []) as RowOf<typeof table>[] };
}

/** The days that have already surprised somebody, and one out of eleven of a whole year. */
export const SOME_DAYS = [
  '2026-08-31',
  '2026-09-01',
  '2026-12-23',
  '2026-12-27',
  '2026-12-31',
  '2027-01-02',
  '2027-01-04',
  '2027-03-10',
  '2028-02-29',
  ...Array.from({ length: 34 }, (_, i) => addDays('2027-08-01', i * 11)),
];

type AnyRow = Record<string, unknown>;

/** Links to a row that is not in the school: `Grade.studentId demo_ecole_stu_x`. */
export function brokenLinks({ rows, school }: WrittenSchool): string[] {
  const ids = new Set<unknown>(['plan']);
  for (const { email } of personasOf(school.slug)) {
    ids.add(school.accountId(email.slice(0, email.indexOf('@'))));
  }
  for (const written of Object.values(rows)) {
    for (const row of written) if ('id' in row) ids.add(row.id);
  }
  return TABLES.flatMap(({ name, links }) =>
    ((rows[name] ?? []) as AnyRow[]).flatMap((row) =>
      links
        .filter(({ column }) => column !== 'tenantId')
        .flatMap(({ column }) => [row[column] ?? []].flat().map((id) => ({ column, id })))
        .filter(({ id }) => !ids.has(id))
        .map(({ column, id }) => `${name}.${column} ${String(id)}`),
    ),
  );
}

/** Rows the database would refuse next to one another. */
export function doubles({ rows }: WrittenSchool): string[] {
  return Prisma.dmmf.datamodel.models.flatMap(({ name, fields, uniqueFields, primaryKey }) => {
    const written = (rows[name as Prisma.ModelName] ?? []) as AnyRow[];
    const keys = [
      ...fields.filter(({ isId, isUnique }) => isId || isUnique).map((field) => [field.name]),
      ...uniqueFields,
      ...(primaryKey ? [primaryKey.fields] : []),
    ];
    return keys.flatMap((columns) => {
      const known = new Set<string>();
      return written.flatMap((row) => {
        const own = columns.filter((column) => column !== 'tenantId');
        if (own.some((column) => row[column] === undefined || row[column] === null)) return [];
        const key = JSON.stringify(own.map((column) => row[column]));
        if (known.has(key)) return [`${name} ${key}`];
        known.add(key);
        return [];
      });
    });
  });
}
