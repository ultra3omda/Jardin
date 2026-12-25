import { createId } from '@paralleldrive/cuid2';
import { InvoiceStatus, type Prisma, RelationType, UserRole } from '@prisma/client';

import { takeInvoiceNumbers } from '../../billing/invoice-number';
import { releaseName } from '../../classes/class-names';
import { describeChanges } from '../../common/audit/audit-trail.service';
import { inDinars } from './cells';
import { IMPORTED_LINE } from './fee-title';
import { groupBy } from '../../common/group-by';
import type { ImportPlan } from './plan';
import type { NewPayment, PaymentRepair, Settlement } from './plan-payments';
import { type GapCode } from './remarks';
import { IMPORT_ORIGIN, type KnownPupil } from './school-snapshot';

export interface ApplyContext {
  tenantId: string;
  /** Of a password nobody knows: a new account opens once its owner has chosen one. */
  passwordHash: string;
  accepted: ReadonlyMap<GapCode, number>;
  now: Date;
}

type Tx = Prisma.TransactionClient;

/** `Student.parentEmail` is required: this is how a file says it has no contact address. */
const NO_CONTACT_ADDRESS = '';
const PARENT_FIRST_NAME = 'Parent';
const CURRENCY = 'TND';

/** Writes a plan. The caller's transaction makes it whole or nothing. */
export async function applyPlan(tx: Tx, plan: ImportPlan, context: ApplyContext): Promise<void> {
  await writeClasses(tx, plan, context);
  await writeAccounts(tx, plan, context);
  await writePupils(tx, plan, context);
  await writeLinks(tx, plan, context);
  await writePayments(tx, plan.payments.create, context);
  await repairPayments(tx, plan.payments.repair, context);
  await trace(tx, context, 'ops.import.completed', 'import', summaryOf(plan, context));
}

async function writeClasses(tx: Tx, { groups, year }: ImportPlan, { tenantId }: ApplyContext) {
  const { schoolYear } = year;
  for (const { name } of groups.create) await releaseName(tx, { tenantId, schoolYear, name });
  await tx.class.createMany({
    data: groups.create.map((schoolClass) => ({ ...schoolClass, tenantId, schoolYear })),
  });
}

async function writeAccounts(
  tx: Tx,
  { families, teachers }: ImportPlan,
  { tenantId, passwordHash, now }: ApplyContext,
) {
  await tx.user.createMany({
    data: [
      ...families.create.map((parent) => ({
        ...parent,
        tenantId,
        passwordHash,
        role: UserRole.PARENT,
        firstName: PARENT_FIRST_NAME,
      })),
      ...teachers.create.map(({ hasMailbox, ...teacher }) => ({
        ...teacher,
        tenantId,
        passwordHash,
        role: UserRole.TEACHER,
        emailVerifiedAt: hasMailbox ? now : null,
      })),
    ],
  });
  for (const { id, lastName } of families.rename) {
    await tx.user.update({ where: { id, tenantId }, data: { lastName } });
  }
  for (const { id, email, externalRef } of teachers.update) {
    const address = email && { email, emailVerifiedAt: now };
    await tx.user.update({ where: { id, tenantId }, data: { externalRef, ...address } });
  }
}

async function writePupils(tx: Tx, { pupils, families }: ImportPlan, context: ApplyContext) {
  const { tenantId } = context;
  const contacts = new Map(families.links.map(({ pupilId, email }) => [pupilId, email]));
  await tx.student.createMany({
    data: pupils.create.map(({ ekId, dateOfBirth, enrollmentDate, ...pupil }) => ({
      ...pupil,
      tenantId,
      externalRef: `ek-student-${ekId}`,
      dateOfBirth: new Date(dateOfBirth),
      enrollmentDate: new Date(enrollmentDate),
      parentEmail: contacts.get(pupil.id) ?? NO_CONTACT_ADDRESS,
    })),
  });

  const updates = new Map(pupils.update.map(({ id, changes }) => [id, changes]));
  for (const { id, known } of pupils.pupils) {
    const parentEmail = contacts.get(id);
    const { externalRef, dateOfBirth, ...changes } = updates.get(id) ?? {};
    const after = {
      ...changes,
      ...(dateOfBirth && { dateOfBirth: new Date(dateOfBirth) }),
      ...(parentEmail && { parentEmail }),
    };
    if (!known || (!externalRef && Object.keys(after).length === 0)) continue;
    await tx.student.update({ where: { id, tenantId }, data: { ...after, externalRef } });
    await tracePupil(tx, context, known, after);
  }
}

/** The same trace as an update by the form, so that the history of a pupil reads as one. */
async function tracePupil(
  tx: Tx,
  context: ApplyContext,
  known: KnownPupil,
  after: Partial<Pick<Prisma.StudentUncheckedCreateInput, 'firstName'>>,
) {
  const { firstName, lastName, classId, classroom, parentEmail, sex } = known;
  const dateOfBirth = new Date(known.dateOfBirth);
  const before = { firstName, lastName, dateOfBirth, classId, classroom, parentEmail, sex };
  const changes = describeChanges(before, after, {
    show: ['firstName', 'lastName', 'dateOfBirth', 'classId', 'classroom', 'parentEmail'],
    hide: ['sex'],
  });
  if (changes.fields.length === 0) return;
  await trace(tx, context, 'student.updated', 'student', { studentId: known.id, ...changes });
}

async function writeLinks(tx: Tx, { families }: ImportPlan, context: ApplyContext) {
  const links = families.links.map(({ parentId, pupilId }) => ({
    parentUserId: parentId,
    studentId: pupilId,
    // EducaKids does not say who the number belongs to: the school can, on the file.
    relationType: RelationType.OTHER,
  }));
  if (links.length === 0) return;
  await tx.parentStudent.createMany({
    data: links.map((link) => ({
      id: createId(),
      tenantId: context.tenantId,
      isPrimaryContact: true,
      ...link,
    })),
  });
  await trace(tx, context, 'parent_link.created', 'parent_link', { links });
}

/**
 * The number of each invoice, in the series of the year it was paid: the invoices
 * that the school writes next follow it.
 */
async function numbersOf(
  tx: Tx,
  payments: readonly NewPayment[],
  tenantId: string,
): Promise<Map<string, string>> {
  const inOrder = [...payments].sort((a, b) =>
    a.settlement.paidOn.localeCompare(b.settlement.paidOn),
  );
  const years = groupBy(inOrder, ({ settlement }) => Number(settlement.paidOn.split('-')[0]));
  const numbers = new Map<string, string>();
  for (const [year, paid] of years) {
    const taken = await takeInvoiceNumbers(tx, { tenantId, year }, paid.length);
    paid.forEach(({ invoiceId }, i) => numbers.set(invoiceId, taken[i]));
  }
  return numbers;
}

async function writePayments(tx: Tx, payments: readonly NewPayment[], { tenantId }: ApplyContext) {
  const numbers = await numbersOf(tx, payments, tenantId);
  await tx.invoice.createMany({
    data: payments.map(
      ({ invoiceId, externalRef, pupilId, title, millimes, dueOn, settlement }) => ({
        id: invoiceId,
        tenantId,
        number: numbers.get(invoiceId),
        externalRef,
        studentId: pupilId,
        title,
        amount: inDinars(millimes),
        currency: CURRENCY,
        status: InvoiceStatus.PAID,
        dueDate: new Date(dueOn),
        paidAt: new Date(settlement.paidOn),
        // The invoice says when it was issued: not the day of the import.
        createdAt: new Date(settlement.paidOn),
      }),
    ),
  });
  await tx.invoiceItem.createMany({ data: payments.map(toLine) });
  await tx.payment.createMany({
    data: payments.map(({ settlement, ...payment }) => toSettlement(payment, settlement)),
  });
}

async function repairPayments(
  tx: Tx,
  repairs: readonly PaymentRepair[],
  { tenantId }: ApplyContext,
) {
  for (const { invoiceId, invoice, settlement } of repairs) {
    const { externalRef, title, createdOn, paidOn } = invoice;
    await tx.invoice.update({
      where: { id: invoiceId, tenantId },
      data: {
        externalRef,
        title,
        ...(createdOn && { createdAt: new Date(createdOn) }),
        ...(paidOn && { paidAt: new Date(paidOn) }),
      },
    });
    await tx.payment.updateMany({
      where: { invoiceId, externalRef: { not: null } },
      data: { externalRef },
    });
    if (settlement?.kind === 'incomplete') {
      const { id, notes, paidOn: receivedOn } = settlement;
      await tx.payment.update({ where: { id }, data: { notes, paidAt: new Date(receivedOn) } });
    }
  }
  await tx.invoiceItem.createMany({
    data: repairs.filter(({ isLineMissing }) => isLineMissing).map(toLine),
  });
  await tx.payment.createMany({
    data: repairs.flatMap(({ invoiceId, invoice, millimes, settlement }) =>
      settlement?.kind === 'missing'
        ? [toSettlement({ invoiceId, millimes, externalRef: invoice.externalRef }, settlement)]
        : [],
    ),
  });
}

function toLine({ invoiceId, millimes }: Pick<NewPayment, 'invoiceId' | 'millimes'>) {
  const amount = inDinars(millimes);
  return { invoiceId, label: IMPORTED_LINE, quantity: 1, unitPrice: amount, amount };
}

function toSettlement(
  { invoiceId, externalRef, millimes }: Pick<NewPayment, 'invoiceId' | 'externalRef' | 'millimes'>,
  { method, reference, notes, paidOn }: Settlement,
) {
  const paidAt = new Date(paidOn);
  return { invoiceId, externalRef, amount: inDinars(millimes), method, reference, notes, paidAt };
}

function summaryOf(
  { year, groups, pupils, families, teachers, payments }: ImportPlan,
  { accepted }: ApplyContext,
): Prisma.InputJsonObject {
  return {
    schoolYear: year.schoolYear,
    classesCreated: groups.create.length,
    pupilsCreated: pupils.create.length,
    pupilsUpdated: pupils.update.length,
    parentsCreated: families.create.length,
    teachersCreated: teachers.create.length,
    paymentsCreated: payments.create.length,
    paymentsRepaired: payments.repair.length,
    accepted: Object.fromEntries(accepted),
  };
}

/** Nobody is signed in while a script runs: the trail says where the change comes from. */
async function trace(
  tx: Tx,
  { tenantId }: ApplyContext,
  action: string,
  resource: string,
  details: Prisma.InputJsonObject,
) {
  await tx.auditLog.create({
    data: {
      id: createId(),
      tenantId,
      action,
      resource,
      metadata: { origin: IMPORT_ORIGIN, ...details },
    },
  });
}
