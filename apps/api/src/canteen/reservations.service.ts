import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { ReservationStatus, UserRole, type CanteenReservation, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CURRENT_PUPIL, currentPupilOrThrow } from '../student-health/shared/current-pupil';
import type {
  ListReservationsQueryDto,
  ReserveClassDto,
  ReserveClassResponseDto,
  ReserveDto,
} from './dto/canteen-extra.dto';

/**
 * G4 — Réservation de repas (reservationcantine). Idempotente par [élève, jour].
 * Un PARENT ne réserve/voit que pour ses enfants.
 */
@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Books a meal. Booking one that exists changes nothing, booking a cancelled
   * one brings it back. A parent books for their own children only.
   *
   * Not an upsert: the unique key names the pupil and the day but not the
   * school, so an upsert would write on whatever row holds the key.
   */
  async reserve(user: AuthenticatedUser, dto: ReserveDto): Promise<CanteenReservation> {
    const tenantId = user.tenantId!;
    const { studentId } = dto;
    if (user.role === UserRole.PARENT) await this.assertOwnChild(tenantId, user.id, studentId);
    await currentPupilOrThrow(this.prisma, tenantId, studentId);

    const meal = { tenantId, studentId, date: new Date(dto.date) };
    await this.prisma.canteenReservation.createMany({
      data: [{ id: createId(), ...meal, createdById: user.id }],
      skipDuplicates: true,
    });
    await this.prisma.canteenReservation.updateMany({
      where: { ...meal, status: ReservationStatus.CANCELLED },
      data: { status: ReservationStatus.RESERVED },
    });
    return this.prisma.canteenReservation.findFirstOrThrow({ where: meal });
  }

  /**
   * Books a meal for every current pupil of a class who has none. A cancelled
   * meal stays cancelled: somebody decided it, for that child and that day.
   */
  async reserveClass(
    user: AuthenticatedUser,
    dto: ReserveClassDto,
  ): Promise<ReserveClassResponseDto> {
    const tenantId = user.tenantId!;
    const { classId } = dto;
    const date = new Date(dto.date);
    const schoolClass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!schoolClass) {
      throw new NotFoundException({
        code: 'CLASS_NOT_FOUND',
        message: "Cette classe n'existe pas ou a été supprimée.",
      });
    }
    const pupils = await this.prisma.student.findMany({
      where: { tenantId, classId, ...CURRENT_PUPIL },
      select: { id: true },
    });
    const existing = await this.prisma.canteenReservation.findMany({
      where: { tenantId, date, studentId: { in: pupils.map((pupil) => pupil.id) } },
      select: { studentId: true, status: true },
    });
    const withMeal = new Set(existing.map((reservation) => reservation.studentId));
    const { count: created } = await this.prisma.canteenReservation.createMany({
      data: pupils
        .filter((pupil) => !withMeal.has(pupil.id))
        .map((pupil) => ({
          id: createId(),
          tenantId,
          studentId: pupil.id,
          date,
          createdById: user.id,
        })),
      skipDuplicates: true,
    });
    const total = pupils.length;
    const cancelled = existing.filter((r) => r.status === ReservationStatus.CANCELLED).length;
    return { created, alreadyReserved: total - created - cancelled, cancelled, total };
  }

  /** A parent may only cancel, and only for their own children. */
  async setStatus(
    user: AuthenticatedUser,
    id: string,
    status: ReservationStatus,
  ): Promise<CanteenReservation> {
    const tenantId = user.tenantId!;
    const existing = await this.prisma.canteenReservation.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: "Cette réservation n'existe pas.",
      });
    }
    if (user.role === UserRole.PARENT) {
      if (status !== ReservationStatus.CANCELLED) {
        throw new ForbiddenException({ code: 'PARENT_CANCEL_ONLY' });
      }
      await this.assertOwnChild(tenantId, user.id, existing.studentId);
    }
    return this.prisma.canteenReservation.update({ where: { id }, data: { status } });
  }

  async list(
    user: AuthenticatedUser,
    query: ListReservationsQueryDto,
  ): Promise<CanteenReservation[]> {
    const tenantId = user.tenantId!;
    const { date, classId, studentId } = query;
    const scope: Prisma.CanteenReservationWhereInput[] = [];
    if (user.role === UserRole.PARENT) {
      const links = await this.prisma.parentStudent.findMany({
        where: { tenantId, parentUserId: user.id },
        select: { studentId: true },
      });
      scope.push({ studentId: { in: links.map((link) => link.studentId) } });
    }
    return this.prisma.canteenReservation.findMany({
      where: {
        tenantId,
        ...(date ? { date: new Date(date) } : {}),
        ...(studentId ? { studentId } : {}),
        ...(classId ? { student: { classId } } : {}),
        AND: scope,
      },
      orderBy: { date: 'desc' },
      take: 500,
    });
  }

  /** Stats : nb repas/jour (RESERVED+SERVED) + répartition des régimes. */
  async stats(tenantId: string, from: string, to: string) {
    const reservations = await this.prisma.canteenReservation.groupBy({
      by: ['date'],
      where: {
        tenantId,
        date: { gte: new Date(from), lte: new Date(to) },
        status: { in: [ReservationStatus.RESERVED, ReservationStatus.SERVED] },
      },
      _count: true,
    });
    const regimes = await this.prisma.mealPlan.groupBy({
      by: ['regime'],
      where: { tenantId, active: true, deletedAt: null },
      _count: true,
    });
    return {
      perDay: reservations.map((r) => ({ date: r.date, count: r._count })),
      regimes: regimes.map((r) => ({ regime: r.regime, count: r._count })),
    };
  }

  private async assertOwnChild(
    tenantId: string,
    parentUserId: string,
    studentId: string,
  ): Promise<void> {
    const link = await this.prisma.parentStudent.findFirst({
      where: { tenantId, parentUserId, studentId },
      select: { id: true },
    });
    if (!link) throw new ForbiddenException({ code: 'STUDENT_NOT_OWNED' });
  }
}
