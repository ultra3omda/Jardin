/**
 * What a demo school holds, table by table. The content files only describe rows;
 * they are written in one place, which is where each of them gets its school.
 */
import { Prisma } from '@prisma/client';

type Models = Prisma.TypeMap['model'];
type CreateManyData<M extends Prisma.ModelName> =
  Models[M]['operations']['createMany']['args']['data'];

/** A row to write, without its school: no content can name another one. */
export type RowOf<M extends Prisma.ModelName> = Omit<
  Extract<CreateManyData<M>, readonly unknown[]>[number],
  'tenantId'
>;

export type SchoolRows = { [M in Prisma.ModelName]?: RowOf<M>[] };

export interface Table {
  name: Prisma.ModelName;
  /** Its name in the database. */
  dbName: string;
  hasTenantId: boolean;
}

type Model = (typeof Prisma.dmmf.datamodel.models)[number];

/** Every table, each one after those it links to. */
export const TABLES: readonly Table[] = sortByLinks(Prisma.dmmf.datamodel.models);

function sortByLinks(models: readonly Model[]): Table[] {
  const sorted: Model[] = [];
  const visit = (model: Model): void => {
    if (sorted.includes(model)) return;
    for (const { relationFromFields, type } of model.fields) {
      const target = models.find(({ name }) => name === type);
      if (relationFromFields?.length && target && target !== model) visit(target);
    }
    sorted.push(model);
  };
  models.forEach(visit);
  return sorted.map(({ name, dbName, fields }) => ({
    name: name as Prisma.ModelName,
    dbName: dbName ?? name,
    hasTenantId: fields.some((field) => field.name === 'tenantId'),
  }));
}

/** Puts together what several files say about the same school. */
export function mergeRows(...parts: SchoolRows[]): SchoolRows {
  const merged: Record<string, object[]> = {};
  for (const [table, rows] of parts.flatMap((part) => Object.entries(part))) {
    merged[table] = [...(merged[table] ?? []), ...rows];
  }
  return merged as SchoolRows;
}

interface TableWriter {
  createMany(args: { data: object[] }): Promise<unknown>;
}

/** Writes the rows of a school, those that others link to first. */
export async function writeRows(
  tx: Prisma.TransactionClient,
  tenantId: string,
  rows: SchoolRows,
): Promise<void> {
  // The rows of each table are typed by `SchoolRows`; the loop only needs to insert them.
  const writers = tx as unknown as Record<string, TableWriter>;
  for (const { name, hasTenantId } of TABLES) {
    const data: object[] = rows[name] ?? [];
    if (data.length === 0) continue;
    await writers[lowerFirst(name)].createMany({
      data: hasTenantId ? data.map((row) => ({ ...row, tenantId })) : data,
    });
  }
}

const lowerFirst = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);
