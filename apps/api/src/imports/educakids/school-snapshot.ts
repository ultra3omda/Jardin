import { type InvoiceStatus, type Prisma, type Sex, StudentStatus, UserRole } from '@prisma/client';
import { z } from 'zod';

import { PROMOTION_COMMITTED, PROMOTION_UNDONE } from '../../classes/promotion-trace';
import { normalizeEmail } from '../../users/accounts/new-account';
import { groupBy } from './group-by';
import { PAYMENT_REF_PREFIX } from './payment-key';

/** How the audit trail tells the writes of this import from those of the school. */
export const IMPORT_ORIGIN = 'educakids';

const EK_STUDENT_REF = /^ek-student-(\d+)$/;

export interface KnownClass {
  id: string;
  name: string;
  level: string;
  isDeleted: boolean;
  hasEducator: boolean;
}

export interface KnownPupil {
  id: string;
  /** The id of the pupil in EducaKids, when an import wrote them. */
  ekId: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: Sex;
  classId: string | null;
  classYear: string | null;
  parentEmail: string;
  /** Archived, or marked as gone: whatever EducaKids says, the school closed this file. */
  hasLeft: boolean;
  parentIds: string[];
  /** The fields somebody changed in Klasso since. */
  editedFields: ReadonlySet<string>;
}

export interface KnownAccount {
  id: string;
  externalRef: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  isClosed: boolean;
}

/** An invoice an import wrote, whichever it was. */
export interface KnownPayment {
  invoiceId: string;
  ref: string;
  ekId: string | null;
  title: string;
  millimes: number;
  status: InvoiceStatus;
  paidOn: string | null;
  dueOn: string;
  issuedOn: string;
  hasLine: boolean;
  settlements: { id: string; paidOn: string; notes: string | null }[];
}

/** What the school already has, as far as an import is concerned. */
export interface SchoolSnapshot {
  tenantId: string;
  /** Of the school year of the import. */
  classes: KnownClass[];
  pupils: KnownPupil[];
  parents: KnownAccount[];
  teachers: KnownAccount[];
  /** The addresses taken by accounts that are not teachers': an address serves once in a school. */
  otherAddresses: ReadonlySet<string>;
  /** The accesses the school took away, as `parentId|pupilId`. */
  closedLinks: ReadonlySet<string>;
  payments: KnownPayment[];
}

type Tx = Prisma.TransactionClient;

export function pairOf(parentId: string, pupilId: string): string {
  return `${parentId}|${pupilId}`;
}

export function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function loadSnapshot(
  tx: Tx,
  tenantId: string,
  schoolYear: string,
): Promise<SchoolSnapshot> {
  const accounts = await tx.user.findMany({
    where: { tenantId },
    select: ACCOUNT_SELECT,
    orderBy: { id: 'asc' },
  });
  const withRole = (role: UserRole) => accounts.filter((account) => account.role === role);
  return {
    tenantId,
    classes: await loadClasses(tx, tenantId, schoolYear),
    pupils: await loadPupils(tx, tenantId, schoolYear),
    parents: withRole(UserRole.PARENT).map(toAccount),
    teachers: withRole(UserRole.TEACHER).map(toAccount),
    otherAddresses: new Set(
      accounts
        .filter(({ role }) => role !== UserRole.TEACHER)
        .map(({ email }) => normalizeEmail(email)),
    ),
    closedLinks: await loadClosedLinks(tx, tenantId),
    payments: await loadPayments(tx, tenantId),
  };
}

const ACCOUNT_SELECT = {
  id: true,
  role: true,
  externalRef: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

function toAccount({
  deletedAt,
  role: _role,
  ...account
}: Prisma.UserGetPayload<{ select: typeof ACCOUNT_SELECT }>): KnownAccount {
  return { ...account, isClosed: deletedAt !== null };
}

async function loadClasses(tx: Tx, tenantId: string, schoolYear: string): Promise<KnownClass[]> {
  const classes = await tx.class.findMany({
    where: { tenantId, schoolYear },
    select: {
      id: true,
      name: true,
      level: true,
      deletedAt: true,
      _count: { select: { teachers: true } },
    },
    orderBy: { id: 'asc' },
  });
  return classes.map(({ deletedAt, _count, ...schoolClass }) => ({
    ...schoolClass,
    isDeleted: deletedAt !== null,
    hasEducator: _count.teachers > 0,
  }));
}

async function loadPupils(tx: Tx, tenantId: string, schoolYear: string): Promise<KnownPupil[]> {
  const pupils = await tx.student.findMany({
    where: { tenantId },
    select: {
      id: true,
      externalRef: true,
      firstName: true,
      lastName: true,
      dateOfBirth: true,
      sex: true,
      classId: true,
      parentEmail: true,
      status: true,
      deletedAt: true,
      class: { select: { schoolYear: true } },
      parentRelations: { select: { parentUserId: true } },
    },
    orderBy: { id: 'asc' },
  });
  const edits = await loadEdits(tx, tenantId, schoolYear);
  return pupils.map(({ externalRef, status, deletedAt, parentRelations, ...pupil }) => ({
    id: pupil.id,
    ekId: EK_STUDENT_REF.exec(externalRef ?? '')?.[1] ?? null,
    firstName: pupil.firstName,
    lastName: pupil.lastName,
    dateOfBirth: dayOf(pupil.dateOfBirth),
    sex: pupil.sex,
    classId: pupil.classId,
    classYear: pupil.class?.schoolYear ?? null,
    parentEmail: pupil.parentEmail,
    hasLeft: deletedAt !== null || status === StudentStatus.ALUMNI,
    parentIds: parentRelations.map(({ parentUserId }) => parentUserId),
    editedFields: edits(pupil.id, pupil.classId),
  }));
}

const editSchema = z.object({
  studentId: z.string(),
  fields: z.array(z.string()),
  origin: z.string().optional(),
});
const promotionSchema = z.object({
  moves: z.array(z.object({ studentIds: z.array(z.string()) })),
});
const mappingSchema = z.record(z.string());

/** Which fields of a pupil the school changed: by the form, or by moving a class up. */
async function loadEdits(
  tx: Tx,
  tenantId: string,
  schoolYear: string,
): Promise<(pupilId: string, classId: string | null) => ReadonlySet<string>> {
  const trail = await tx.auditLog.findMany({
    where: {
      tenantId,
      action: { in: ['student.updated', PROMOTION_COMMITTED, PROMOTION_UNDONE] },
    },
    select: { metadata: true },
  });
  const edits = trail.flatMap(({ metadata }) => {
    const edit = editSchema.safeParse(metadata);
    if (edit.success) return edit.data.origin === IMPORT_ORIGIN ? [] : [edit.data];
    const promotion = promotionSchema.safeParse(metadata);
    const moves = promotion.success ? promotion.data.moves : [];
    return moves
      .flatMap(({ studentIds }) => studentIds)
      .map((studentId) => ({ studentId, fields: ['classId'] }));
  });
  const byPupil = groupBy(edits, ({ studentId }) => studentId);

  // Before the trail kept them, a promotion only said which class became which.
  const promotions = await tx.classPromotionLog.findMany({
    where: { tenantId, toYear: schoolYear },
    select: { mapping: true },
  });
  const promotedTo = new Set(
    promotions.flatMap(({ mapping }) => Object.values(mappingSchema.safeParse(mapping).data ?? {})),
  );
  return (pupilId, classId) =>
    new Set([
      ...(byPupil.get(pupilId) ?? []).flatMap(({ fields }) => fields),
      ...(classId && promotedTo.has(classId) ? ['classId'] : []),
    ]);
}

const closedLinkSchema = z.object({ parentUserId: z.string(), studentId: z.string() });

async function loadClosedLinks(tx: Tx, tenantId: string): Promise<Set<string>> {
  const closed = await tx.auditLog.findMany({
    where: { tenantId, action: 'parent_link.deleted' },
    select: { metadata: true },
  });
  return new Set(
    closed.flatMap(({ metadata }) => {
      const link = closedLinkSchema.safeParse(metadata);
      return link.success ? [pairOf(link.data.parentUserId, link.data.studentId)] : [];
    }),
  );
}

async function loadPayments(tx: Tx, tenantId: string): Promise<KnownPayment[]> {
  const invoices = await tx.invoice.findMany({
    where: { tenantId, externalRef: { startsWith: PAYMENT_REF_PREFIX } },
    select: {
      id: true,
      externalRef: true,
      title: true,
      amount: true,
      status: true,
      paidAt: true,
      dueDate: true,
      createdAt: true,
      student: { select: { externalRef: true } },
      payments: { select: { id: true, paidAt: true, notes: true } },
      _count: { select: { items: true } },
    },
    orderBy: { id: 'asc' },
  });
  return invoices.map((invoice) => ({
    invoiceId: invoice.id,
    ref: invoice.externalRef ?? '',
    ekId: EK_STUDENT_REF.exec(invoice.student?.externalRef ?? '')?.[1] ?? null,
    title: invoice.title,
    millimes: invoice.amount.times(1000).toNumber(),
    status: invoice.status,
    paidOn: invoice.paidAt && dayOf(invoice.paidAt),
    dueOn: dayOf(invoice.dueDate),
    issuedOn: dayOf(invoice.createdAt),
    hasLine: invoice._count.items > 0,
    settlements: invoice.payments.map(({ id, paidAt, notes }) => ({
      id,
      paidOn: dayOf(paidAt),
      notes,
    })),
  }));
}
