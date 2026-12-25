import type { PrismaClient } from '@prisma/client';

import type { School } from './school';
import { SCHOOL_TABLES, tableOf, type Link, type Table } from './schema';

/**
 * A fingerprint of every table of a school, by table: any change of any row,
 * wherever it comes from, changes one. Compared as a whole, two of them show
 * which tables differ.
 */
export async function fingerprintOf(
  db: PrismaClient,
  { tenantId }: School,
): Promise<Record<string, string>> {
  const parts = SCHOOL_TABLES.map(
    (table) =>
      `SELECT '${table.name}' AS name, count(*) || ' ' || md5(string_agg(t::text, ',' ORDER BY t::text)) AS sum
       FROM "${table.dbName}" t WHERE ${schoolOf('t', table)} = $1`,
  );
  const rows = await db.$queryRawUnsafe<Array<{ name: string; sum: string }>>(
    parts.join(' UNION ALL '),
    tenantId,
  );
  return Object.fromEntries(rows.map(({ name, sum }) => [name, sum]));
}

/**
 * The rows that link to a row of another school, as "Grade.studentId: x -> y".
 * There must never be one, whoever asked for it and however.
 */
export async function linksBetweenSchools(db: PrismaClient, schools: School[]): Promise<string[]> {
  const parts = SCHOOL_TABLES.flatMap((table) =>
    table.links
      .filter((link) => link !== table.owner && link.target !== 'SubscriptionPlan')
      .filter(({ target }) => target !== 'Tenant')
      .map((link) => linksToOthers(table, link)),
  );
  const rows = await db.$queryRawUnsafe<Array<{ link: string }>>(
    parts.join(' UNION ALL '),
    schools.map(({ tenantId }) => tenantId),
  );
  return rows.map(({ link }) => link).sort();
}

function linksToOthers(table: Table, { column, target, isList }: Link): string {
  const targetTable = tableOf(target);
  const isLinked = isList ? `y.id = ANY(x."${column}")` : `y.id = x."${column}"`;
  return `
    SELECT '${table.name}.${column}: ' || x::text || ' -> ' || y.id AS link
    FROM "${table.dbName}" x JOIN "${targetTable.dbName}" y ON ${isLinked}
    WHERE ${schoolOf('y', targetTable)} = ANY($1::text[])
      AND ${schoolOf('x', table)} IS DISTINCT FROM ${schoolOf('y', targetTable)}`;
}

/** The school of a row, in SQL: its own column, or the one of the row it belongs to. */
function schoolOf(alias: string, { owner }: Table): string {
  if (!owner) return `${alias}."tenantId"`;
  const { dbName } = tableOf(owner.target);
  return `(SELECT "tenantId" FROM "${dbName}" WHERE id = ${alias}."${owner.column}")`;
}
