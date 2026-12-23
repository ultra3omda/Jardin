import { createHash } from 'node:crypto';

import type { PrismaClient } from '@prisma/client';

import { SCHOOL_TABLES, tableOf, type Table } from './schema';

/** What a school holds: `{ Student: ['demo_ecole_stu_lina_ben_ali:5f3a…'] }`. */
export type SchoolContent = Record<string, string[]>;

type Row = Record<string, unknown>;

/** Not the content of a school: what happened in it, and who is signed in. */
const APART = new Set(['AuditLog', 'RefreshToken']);
/** Never twice the same, whatever the school holds. */
const CHANGING = new Set(['createdAt', 'updatedAt', 'passwordHash']);

/** Every table of a school with a print of each of its rows, in a stable order. */
export async function contentOf(
  db: Pick<PrismaClient, '$queryRawUnsafe'>,
  tenantId: string,
): Promise<SchoolContent> {
  const content: SchoolContent = {};
  for (const table of SCHOOL_TABLES) {
    if (APART.has(table.name)) continue;
    const rows = await db.$queryRawUnsafe<Row[]>(
      `SELECT * FROM "${table.dbName}" WHERE ${ofSchool(table)}`,
      tenantId,
    );
    if (rows.length > 0) content[table.name] = rows.map(printOf).sort();
  }
  return content;
}

export const countsOf = (content: SchoolContent): Record<string, number> =>
  Object.fromEntries(Object.entries(content).map(([table, rows]) => [table, rows.length]));

/** The lines of an invoice belong to the school of the invoice. */
function ofSchool({ owner }: Table): string {
  if (!owner) return '"tenantId" = $1';
  const { dbName } = tableOf(owner.target);
  return `"${owner.column}" IN (SELECT "id" FROM "${dbName}" WHERE "tenantId" = $1)`;
}

function printOf(row: Row): string {
  const facts = Object.entries(row).filter(([column]) => !CHANGING.has(column));
  const print = createHash('sha1').update(JSON.stringify(facts)).digest('hex');
  return `${typeof row.id === 'string' ? row.id : ''}:${print}`;
}
