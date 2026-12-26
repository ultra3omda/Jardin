import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../../attendance/classroom/calendar-day';

type Db = Prisma.TransactionClient;

export interface SchoolMember {
  id: string;
  tenantId: string;
}

const CHILD = {
  select: { id: true, firstName: true, lastName: true, dateOfBirth: true, classroom: true },
} as const satisfies { select: Prisma.StudentSelect };

/** The children of a parent, the appointments they asked for and the invoices they see. */
export async function readFamily(db: Db, parent: SchoolMember) {
  const children = await readChildren(db, parent);
  const [appointments, invoices] = await Promise.all([
    readAppointments(db, parent),
    readInvoices(
      db,
      parent.tenantId,
      children.map(({ id }) => id),
    ),
  ]);
  return { children, appointments, invoices };
}

async function readChildren(db: Db, { id, tenantId }: SchoolMember) {
  const links = await db.parentStudent.findMany({
    where: { parentUserId: id, tenantId },
    orderBy: { createdAt: 'asc' },
    select: { relationType: true, isPrimaryContact: true, createdAt: true, student: CHILD },
  });
  return links.map(({ relationType, isPrimaryContact, createdAt, student }) => ({
    ...student,
    dateOfBirth: fromDateColumn(student.dateOfBirth),
    relation: relationType,
    isPrimaryContact,
    linkedAt: createdAt,
  }));
}

async function readAppointments(db: Db, { id, tenantId }: SchoolMember) {
  const [appointments, types] = await Promise.all([
    db.appointment.findMany({
      where: { parentUserId: id, tenantId },
      orderBy: { createdAt: 'asc' },
      select: {
        typeId: true,
        studentId: true,
        status: true,
        note: true,
        createdAt: true,
        slot: { select: { startsAt: true, endsAt: true } },
      },
    }),
    db.appointmentType.findMany({ where: { tenantId }, select: { id: true, name: true } }),
  ]);
  const nameOf = new Map(types.map((type) => [type.id, type.name]));
  return appointments.map(({ typeId, slot, ...appointment }) => ({
    type: nameOf.get(typeId) ?? null,
    ...slot,
    ...appointment,
  }));
}

/** The same invoices as on the page of a parent, with what was paid on each. */
function readInvoices(db: Db, tenantId: string, childIds: string[]) {
  return db.invoice.findMany({
    where: { tenantId, studentId: { in: childIds } },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    select: {
      studentId: true,
      number: true,
      title: true,
      amount: true,
      currency: true,
      status: true,
      dueDate: true,
      paidAt: true,
      notes: true,
      createdAt: true,
      items: { select: { label: true, quantity: true, unitPrice: true, amount: true } },
      payments: {
        orderBy: { paidAt: 'asc' },
        select: { amount: true, method: true, reference: true, paidAt: true },
      },
    },
  });
}
