/**
 * What happens in a school in one day: register, journal, activities, canteen,
 * infirmary, invoices and announcements, written straight into the test
 * database. Days count from today at the school, so that no clock is frozen.
 */
import { dayRangeIn, isoDateIn } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import type { AttendanceStatus, Prisma, Student, Tenant, User } from '@prisma/client';

import type { PrismaService } from '../../src/common/prisma/prisma.service';

const DAY_MS = 86_400_000;
const ISO_DAY_LENGTH = 10;

type Pupil = Pick<Student, 'id' | 'classId'>;

export class SchoolDay {
  constructor(
    private readonly prisma: PrismaService,
    private readonly school: Pick<Tenant, 'id' | 'timezone'>,
    /** Signs everything recorded here. */
    private readonly author: Pick<User, 'id'>,
  ) {}

  /** `offset` days from today, as a DATE column holds it. */
  day(offset = 0): Date {
    return new Date(Date.parse(isoDateIn(this.school.timezone)) + offset * DAY_MS);
  }

  /** The middle of that day, at the school. */
  noon(offset = 0): Date {
    const day = this.day(offset).toISOString().slice(0, ISO_DAY_LENGTH);
    return new Date(dayRangeIn(this.school.timezone, day).start.getTime() + DAY_MS / 2);
  }

  async mark(pupil: Pupil, status: AttendanceStatus, offset = 0): Promise<void> {
    await this.prisma.attendance.create({
      data: {
        ...this.row(),
        studentId: pupil.id,
        classId: pupil.classId,
        date: this.day(offset),
        status,
        recordedById: this.author.id,
      },
    });
  }

  async writeJournal(
    pupil: Pupil,
    data: Partial<Prisma.DailyLogEntryUncheckedCreateInput> = {},
  ): Promise<void> {
    await this.prisma.dailyLogEntry.create({
      data: {
        ...this.row(),
        studentId: pupil.id,
        date: this.day(),
        meals: 'A tout mangé',
        authorId: this.author.id,
        ...data,
      },
    });
  }

  async plan(data: Partial<Prisma.ActivityUncheckedCreateInput> = {}): Promise<void> {
    await this.prisma.activity.create({
      data: { ...this.row(), name: 'Peinture', scheduledAt: this.noon(), ...data },
    });
  }

  /** An invoice due `dueIn` days from today, with what was already paid on it. */
  async bill(
    pupil: Pupil | null,
    amount: string,
    dueIn: number,
    { paid, ...data }: Partial<Prisma.InvoiceUncheckedCreateInput> & { paid?: string } = {},
  ): Promise<void> {
    await this.prisma.invoice.create({
      data: {
        ...this.row(),
        studentId: pupil?.id ?? null,
        title: 'Frais de scolarité',
        amount,
        dueDate: this.day(dueIn),
        ...(paid
          ? { status: 'PARTIAL', payments: { create: { amount: paid, method: 'cash' } } }
          : {}),
        ...data,
      },
    });
  }

  async bookMeal(
    pupil: Pupil,
    data: Partial<Prisma.CanteenReservationUncheckedCreateInput> = {},
  ): Promise<void> {
    await this.prisma.canteenReservation.create({
      data: {
        ...this.row(),
        studentId: pupil.id,
        date: this.day(),
        createdById: this.author.id,
        ...data,
      },
    });
  }

  async addBus(data: Partial<Prisma.BusRouteUncheckedCreateInput> = {}): Promise<void> {
    await this.prisma.busRoute.create({
      data: { ...this.row(), name: 'Ligne nord', departureTime: '07:15', ...data },
    });
  }

  async treat(
    pupil: Pupil,
    data: Partial<Prisma.InfirmaryVisitUncheckedCreateInput> = {},
  ): Promise<void> {
    await this.prisma.infirmaryVisit.create({
      data: {
        ...this.row(),
        studentId: pupil.id,
        visitedAt: this.noon(),
        reason: 'Genou écorché',
        recordedById: this.author.id,
        ...data,
      },
    });
  }

  async announce(
    title: string,
    data: Partial<Prisma.AnnouncementUncheckedCreateInput> = {},
  ): Promise<void> {
    await this.prisma.announcement.create({
      data: {
        ...this.row(),
        title,
        body: 'Texte de l’annonce',
        authorId: this.author.id,
        publishAt: new Date(Date.now() - DAY_MS),
        ...data,
      },
    });
  }

  private row(): { id: string; tenantId: string } {
    return { id: createId(), tenantId: this.school.id };
  }
}
