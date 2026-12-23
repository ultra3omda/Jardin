import { Prisma } from '@prisma/client';

export type ModelName = Prisma.ModelName;
export type Field = (typeof Prisma.dmmf.datamodel.models)[number]['fields'][number];

export interface Table {
  name: ModelName;
  /** Its name in the database. */
  dbName: string;
  columns: Field[];
  links: Link[];
  hasTenantId: boolean;
  /**
   * For a table of a school without a `tenantId` (the lines of an invoice): the
   * link to the row it belongs to, which has one.
   */
  owner?: Link;
}

/** A column that holds the id of a row of another table, or a list of them. */
export interface Link {
  column: string;
  target: ModelName;
  isList: boolean;
  isRequired: boolean;
}

/**
 * Columns that hold the id of a row although the schema does not declare it:
 * the database lets anything in, only the code protects them. `null`: not one
 * of our rows. A column whose name ends in "Id" must be declared or be here.
 */
const UNDECLARED_LINKS: Record<string, ModelName | null> = {
  authorId: 'User',
  closedById: 'User',
  consumedByUserId: 'User',
  createdById: 'User',
  executedById: 'User',
  generatedById: 'User',
  openedById: 'User',
  parentUserId: 'User',
  recordedById: 'User',
  staffUserId: 'User',
  cashSessionId: 'CashRegisterSession',
  dishIds: 'Dish',
  expenseId: 'Expense',
  feeTypeId: 'FeeType',
  invoiceId: 'Invoice',
  paymentId: 'Payment',
  studentId: 'Student',
  typeId: 'AppointmentType',
  batchId: null,
  gatewayOrderId: null,
  relatedId: null,
  taxId: null,
};

const LOOKS_LIKE_A_LINK = /[a-z]Ids?$/;

const models = Prisma.dmmf.datamodel.models;

/** Every table of the database, each one after the tables it links to. */
export const TABLES: Table[] = sortByLinks(models.map(describeTable));

/** The tables that hold data of a school. */
export const SCHOOL_TABLES = TABLES.filter((table) => table.hasTenantId || table.owner);

export function tableOf(name: ModelName): Table {
  const table = TABLES.find((candidate) => candidate.name === name);
  if (!table) throw new Error(`Unknown table ${name}`);
  return table;
}

function describeTable(model: (typeof models)[number]): Table {
  const name = model.name as ModelName;
  const columns = model.fields.filter(({ kind }) => kind !== 'object');
  const links = columns.flatMap((column) => {
    const target = linkOf(model, column);
    if (!target) return [];
    const { name: columnName, isList, isRequired } = column;
    return [{ column: columnName, target, isList, isRequired }];
  });
  const hasTenantId = columns.some((column) => column.name === 'tenantId');
  const owner = hasTenantId ? undefined : links.find(isOwner);
  return { name, dbName: model.dbName ?? name, columns, links, hasTenantId, owner };
}

function isOwner({ target, isRequired }: Link): boolean {
  const fields = models.find(({ name }) => name === target)?.fields ?? [];
  return isRequired && fields.some(({ name }) => name === 'tenantId');
}

function linkOf(model: (typeof models)[number], column: Field): ModelName | null {
  const relation = model.fields.find((field) => field.relationFromFields?.includes(column.name));
  if (relation) return relation.type as ModelName;
  if (!LOOKS_LIKE_A_LINK.test(column.name)) return null;
  const target = UNDECLARED_LINKS[column.name];
  if (target === undefined) {
    throw new Error(
      `${model.name}.${column.name} looks like the id of a row, but the schema does not say of ` +
        'which table. Declare the relation, or add the column to UNDECLARED_LINKS.',
    );
  }
  return target;
}

function sortByLinks(tables: Table[]): Table[] {
  const sorted: Table[] = [];
  const visit = (table: Table): void => {
    if (sorted.includes(table)) return;
    for (const { target } of table.links) {
      const next = tables.find(({ name }) => name === target);
      if (next && next !== table) visit(next);
    }
    sorted.push(table);
  };
  tables.forEach(visit);
  return sorted;
}
