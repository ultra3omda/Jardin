import { Injectable } from '@nestjs/common';
import { type AppointmentSlot, type Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { fullName } from '../student-health/shared/pupil-entries';
import { childrenOf } from '../students/student-visibility';
import type { AppointmentDto, AppointmentSlotDto } from './dto/appointments.dto';

export const WITH_SLOT = { slot: true } satisfies Prisma.AppointmentInclude;
export type AppointmentRow = Prisma.AppointmentGetPayload<{ include: typeof WITH_SLOT }>;

/** What is said of the people of an appointment: never how to reach them. */
export const PERSON = {
  id: true,
  firstName: true,
  lastName: true,
  role: true,
} satisfies Prisma.UserSelect;
export type Person = Prisma.UserGetPayload<{ select: typeof PERSON }>;

type Reader = Pick<AuthenticatedUser, 'id' | 'tenantId' | 'role'>;

/**
 * Appointments with the names of the people, the child and the reason they are
 * about: the table only holds their ids.
 */
@Injectable()
export class AppointmentViews {
  constructor(private readonly prisma: PrismaService) {}

  async of(rows: AppointmentRow[], reader: Reader): Promise<AppointmentDto[]> {
    const tenantId = reader.tenantId!;
    const [people, pupils, types] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          tenantId,
          id: { in: rows.flatMap((row) => [row.parentUserId, row.slot.staffUserId]) },
        },
        select: PERSON,
      }),
      this.prisma.student.findMany({
        where: {
          tenantId,
          id: { in: rows.flatMap((row) => row.studentId ?? []) },
          // Bookings made before the link was checked may name the child of somebody else.
          ...(reader.role === UserRole.PARENT && childrenOf(reader.id)),
        },
        select: { id: true, firstName: true, lastName: true },
      }),
      this.prisma.appointmentType.findMany({
        where: { tenantId, id: { in: rows.map((row) => row.typeId) } },
        select: { id: true, name: true },
      }),
    ]);
    const nameOf = (id: string | null, among: Array<Omit<Person, 'role'>>): string | null => {
      const found = among.find((one) => one.id === id);
      return found ? fullName(found) : null;
    };
    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      slotId: row.slotId,
      slot: slotView(
        row.slot,
        people.find(({ id }) => id === row.slot.staffUserId),
      ),
      typeId: row.typeId,
      typeName: types.find(({ id }) => id === row.typeId)?.name ?? null,
      parentUserId: row.parentUserId,
      parentName: nameOf(row.parentUserId, people),
      studentId: row.studentId,
      studentName: nameOf(row.studentId, pupils),
      note: mayReadNote(row, reader) ? row.note : null,
      createdAt: row.createdAt,
    }));
  }
}

export function slotView(slot: AppointmentSlot, host: Person | undefined): AppointmentSlotDto {
  return {
    id: slot.id,
    staffUserId: slot.staffUserId,
    staffName: host ? fullName(host) : null,
    staffRole: host?.role ?? null,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    isBooked: slot.isBooked,
  };
}

/** What a family writes is for the person they meet; the office only runs the agenda. */
const mayReadNote = ({ parentUserId, slot }: AppointmentRow, reader: Reader): boolean =>
  [parentUserId, slot.staffUserId].includes(reader.id) || reader.role === UserRole.SCHOOL_ADMIN;
