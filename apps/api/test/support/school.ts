import { Prisma, type PrismaClient } from '@prisma/client';

import { deleteSchools } from './delete-schools';
import { SCHOOL_TABLES, tableOf, type Field, type ModelName, type Table } from './schema';

/**
 * A complete school: at least one row in every table that holds school data,
 * all linked together, with two families of one child each. It is made from the
 * Prisma schema, so a new table is part of it without a change here.
 *
 * Every id and every free text of a school starts with its mark, and what
 * belongs to a family starts with the mark of the family. So an answer of the
 * API that contains a mark contains data of that school or family.
 */
export interface School {
  mark: string;
  tenantId: string;
  families: { one: Family; two: Family };
  rows: Rows;
}

export interface Family {
  mark: string;
  /** What the family owns, and what it shares with the rest of the school. */
  rows: Rows;
}

/** The people of a school, and one row of each table, by id. */
export type Rows = Record<Person | ModelName, string>;
export type Person = (typeof PEOPLE)[number];

type Value = string | number | boolean | Date | object;
type Row = Record<string, Value>;

export const PEOPLE = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'] as const;

const PAST = new Date('2025-10-10T09:00:00.000Z');
/** For several hundred schools at once. */
const CREATION_TIMEOUT_MS = 60_000;

/** Tables where each family has its own row, on top of those linked to a child. */
const FAMILY_TABLES: ModelName[] = ['Student', 'Conversation', 'Notification', 'AppointmentSlot'];

/** Columns that need more than any text, any number or any date. */
const COLUMNS: Record<string, Value> = {
  'AppointmentSlot.startsAt': new Date('2098-01-01T09:00:00.000Z'),
  'AppointmentSlot.endsAt': new Date('2098-01-01T09:30:00.000Z'),
  'BusRoute.departureTime': '07:15',
  'BusRoute.returnTime': '16:45',
  'BusStop.pickupTime': '07:20',
  'Class.schoolYear': '2025-2026',
  'Evaluation.maxScore': 20,
  'FeeAssignment.schoolYear': '2025-2026',
  'FeeType.schoolYear': '2025-2026',
  'GradePeriod.schoolYear': '2025-2026',
  'GradePeriod.startDate': new Date('2025-09-01'),
  'GradePeriod.endDate': new Date('2025-12-15'),
  'HealthRecord.bloodType': 'O+',
  'Invoice.amount': 100,
  'InvoiceItem.unitPrice': 100,
  'InvoiceItem.amount': 100,
  'Payment.method': 'cash',
  'Payslip.period': '2025-10',
  'SchoolCalendarEvent.schoolYear': '2025-2026',
  'TimeSlot.periodStart': '08:00',
  'TimeSlot.periodEnd': '09:00',
  // Shown to the families.
  'ActivityReport.visibleToParent': true,
  'Observation.visibleToParent': true,
};

/** Optional links left empty: once set, the row is no longer open to changes. */
const NO_LINK = ['FeeInstallment.invoiceId', 'InviteToken.consumedByUserId'];

const MADE_UP: Record<string, Value> = {
  Boolean: true,
  DateTime: PAST,
  Decimal: 10,
  Float: 10,
  Int: 1,
  Json: {},
};

export async function createSchools(
  db: PrismaClient,
  marks: string[],
  passwordHash: string,
): Promise<School[]> {
  const drafts = marks.map(draftSchool);
  const limits = await textLimits(db);

  await db.$transaction(
    async (tx) => {
      await tx.tenant.createMany({ data: drafts.map(({ school }) => tenantRow(school)) });
      await tx.subscriptionPlan.createMany({ data: marks.map(planRow) });
      const people = drafts.flatMap(({ school }) => peopleRows(school, passwordHash));
      await tx.user.createMany({ data: people });
      for (const table of SCHOOL_TABLES) {
        if (table.name === 'User') continue;
        const data = drafts
          .flatMap(({ owners }) => owners(table))
          .map((o) => rowOf(table, o, limits));
        await delegateOf(tx, table.name).createMany({ data });
      }
      // The parent is there already: somebody has to read what they write.
      await tx.conversationParticipant.createMany({
        data: drafts.flatMap(({ school: { families } }) =>
          [families.one, families.two].map(({ rows }) => ({
            conversationId: rows.Conversation,
            userId: rows.TEACHER,
          })),
        ),
      });
    },
    { timeout: CREATION_TIMEOUT_MS },
  );
  return drafts.map(({ school }) => school);
}

/** The address a person of a school signs in with. */
export function emailOf(personId: string): string {
  return `${personId}@boundaries.test`;
}

/** Removes the schools whose mark starts like this, with all their rows. */
export async function deleteSchoolsMarked(db: PrismaClient, prefix: string): Promise<void> {
  const marked = { id: { startsWith: prefix } };
  const schools = await db.tenant.findMany({ where: marked, select: { id: true } });
  await deleteSchools(
    db,
    schools.map(({ id }) => id),
  );
  await db.subscriptionPlan.deleteMany({ where: marked });
}

/** Who a row is made for: the school as a whole, or one of its families. */
interface Owner {
  mark: string;
  tenantId: string;
  rows: Rows;
}

interface Draft {
  school: School;
  owners: (table: Table) => Owner[];
}

/** Every id is known before the first row is written: rows can link freely. */
function draftSchool(mark: string): Draft {
  const tenantId = `${mark}-tenant`;
  const shared = SCHOOL_TABLES.filter((table) => !belongsToFamily(table));
  const own = SCHOOL_TABLES.filter(belongsToFamily);
  const common = {
    Tenant: tenantId,
    SubscriptionPlan: `${mark}-plan`,
    SCHOOL_ADMIN: `${mark}-admin`,
    TEACHER: `${mark}-teacher`,
    STAFF: `${mark}-staff`,
    ...idsOf(shared, mark),
    User: `${mark}-teacher`,
  };
  const familyOf = (name: string): Family => {
    const familyMark = `${mark}-family-${name}`;
    const ids = {
      PARENT: `${familyMark}-parent`,
      ...idsOf(own, familyMark),
      // Offered to everybody: only the appointment taken in it is private.
      AppointmentSlot: `${mark}-slot-${name}`,
    };
    return { mark: familyMark, rows: { ...common, ...ids } as Rows };
  };
  const families = { one: familyOf('one'), two: familyOf('two') };
  const { one, two } = families;
  const school = { mark, tenantId, families, rows: one.rows };
  return {
    school,
    owners: (table) =>
      belongsToFamily(table)
        ? [one, two].map((family) => ({ ...family, tenantId }))
        : [{ mark, tenantId, rows: one.rows }],
  };
}

function idsOf(tables: Table[], mark: string): Partial<Rows> {
  return Object.fromEntries(tables.map(({ name }) => [name, `${mark}-${name.toLowerCase()}`]));
}

export function belongsToFamily(table: Table): boolean {
  if (FAMILY_TABLES.includes(table.name)) return true;
  return table.links.some(
    ({ column, target }) =>
      column === 'parentUserId' || (target !== table.name && belongsToFamily(tableOf(target))),
  );
}

function tenantRow({ mark, tenantId }: School): Prisma.TenantCreateManyInput {
  return { id: tenantId, name: `${mark} école`, slug: mark, type: 'PRIMARY_SCHOOL' };
}

function planRow(mark: string): Prisma.SubscriptionPlanCreateManyInput {
  return { id: `${mark}-plan`, code: `${mark}-plan`, name: `${mark} plan`, price: 10 };
}

function peopleRows(
  { tenantId, families: { one, two } }: School,
  passwordHash: string,
): Prisma.UserCreateManyInput[] {
  const people = [...PEOPLE.map((role) => ({ role, id: one.rows[role] }))];
  return [...people, { role: 'PARENT' as const, id: two.rows.PARENT }].map(({ role, id }) => ({
    id,
    tenantId,
    role,
    email: emailOf(id),
    passwordHash,
    firstName: `${id} prénom`,
    lastName: `${id} nom`,
    emailVerifiedAt: PAST,
  }));
}

function rowOf(table: Table, owner: Owner, limits: Map<string, number>): Row {
  const row: Row = {};
  for (const column of table.columns) {
    const value = valueOf(table, column, owner);
    const limit = limits.get(`${table.dbName}.${column.name}`);
    if (value === undefined) continue;
    row[column.name] = typeof value === 'string' && limit ? value.slice(0, limit) : value;
  }
  return row;
}

function valueOf(table: Table, column: Field, owner: Owner): Value | undefined {
  const fixed = COLUMNS[`${table.name}.${column.name}`];
  if (fixed !== undefined) return fixed;
  if (column.name === 'id') return owner.rows[table.name];
  if (column.name === 'tenantId') return owner.tenantId;
  if (column.name === 'parentEmail') return emailOf(owner.rows.PARENT);

  const link = table.links.find((candidate) => candidate.column === column.name);
  if (link) return linkValue(table, link, owner);
  if (column.isList) return undefined;
  if (column.type === 'String') return `${owner.rows[table.name]} ${column.name}`;
  if (!column.isRequired || column.hasDefaultValue || column.isUpdatedAt) return undefined;
  return column.kind === 'enum' ? firstValueOf(column.type) : MADE_UP[column.type];
}

function linkValue(
  table: Table,
  { column, target, isList, isRequired }: Table['links'][number],
  { rows }: Owner,
): Value | undefined {
  if (target === table.name || NO_LINK.includes(`${table.name}.${column}`)) return undefined;
  if (target !== 'User') return isList ? [rows[target]] : rows[target];
  // An optional link to a person says that something was done: closed, reviewed.
  if (!isRequired && column !== 'teacherUserId') return undefined;
  return rows[personIn(table, column)];
}

function personIn(table: Table, column: string): Person {
  if (column === 'parentUserId') return 'PARENT';
  if (column === 'teacherUserId' || column === 'staffUserId') return 'TEACHER';
  if (column === 'userId' || column === 'senderId') {
    return belongsToFamily(table) ? 'PARENT' : 'TEACHER';
  }
  return 'SCHOOL_ADMIN';
}

function firstValueOf(enumName: string): string {
  const found = Prisma.dmmf.datamodel.enums.find(({ name }) => name === enumName);
  if (!found?.values[0]) throw new Error(`Unknown enum ${enumName}`);
  return found.values[0].name;
}

/** The longest text each column accepts, for those that have a limit. */
async function textLimits(db: PrismaClient): Promise<Map<string, number>> {
  const columns = await db.$queryRaw<Array<{ key: string; limit: number }>>`
    SELECT table_name || '.' || column_name AS "key", character_maximum_length AS "limit"
    FROM information_schema.columns
    WHERE table_schema = current_schema() AND character_maximum_length IS NOT NULL`;
  return new Map(columns.map(({ key, limit }) => [key, limit]));
}

interface Delegate {
  createMany(args: { data: Row[] }): Promise<unknown>;
}

function delegateOf(tx: Prisma.TransactionClient, model: ModelName): Delegate {
  const key = `${model.charAt(0).toLowerCase()}${model.slice(1)}` as Uncapitalize<ModelName>;
  return tx[key] as unknown as Delegate;
}
