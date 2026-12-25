import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import {
  MealRegime,
  ReservationStatus,
  UserRole,
  type CanteenReservation,
  type Prisma,
} from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { currentPupilOrThrow } from '../student-health/shared/current-pupil';
import { fullName, pupilFilter } from '../student-health/shared/pupil-entries';
import { compareByName } from '../students/student-name-search';
import { CURRENT_STUDENT } from '../students/student-roster';
import { allergenWatch } from './allergens';
import type {
  ListReservationsQueryDto,
  ReserveClassDto,
  ReserveClassResponseDto,
  ReserveDto,
} from './dto/canteen-extra.dto';
import type { CanteenStatsResponseDto, ReservationResponseDto } from './dto/reservation.dto';
import { dishesServedOn } from './menu-dishes';
import { dietOf, kitchenView } from './pupil-diet';

/** Meals given to a caller who names no day: the most recent ones. */
const MEALS_WITHOUT_A_DAY = 500;

/**
 * The pupils someone may book for. To a parent, those of the other families are
 * not there: a refusal of its own would say that they are.
 */
const mayBookFor = ({ role, id, tenantId }: AuthenticatedUser): Prisma.StudentWhereInput =>
  role === UserRole.PARENT
    ? { parentRelations: { some: { tenantId: tenantId!, parentUserId: id } } }
    : {};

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
    await currentPupilOrThrow(this.prisma, tenantId, studentId, mayBookFor(user));

    const meal = { tenantId, studentId, date: new Date(dto.date) };
    await this.refuseDayOver(user, meal.date);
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
      where: { tenantId, classId, ...CURRENT_STUDENT },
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

  /** A parent may only cancel, only for their own children, and before the meal. */
  async setStatus(
    user: AuthenticatedUser,
    id: string,
    status: ReservationStatus,
  ): Promise<CanteenReservation> {
    const tenantId = user.tenantId!;
    const existing = await this.prisma.canteenReservation.findFirst({
      where: { id, tenantId, student: mayBookFor(user) },
      select: { date: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: "Cette réservation n'existe pas.",
      });
    }
    if (user.role === UserRole.PARENT && status !== ReservationStatus.CANCELLED) {
      throw new ForbiddenException({
        code: 'PARENT_CANCEL_ONLY',
        message: 'Depuis un compte parent, un repas réservé peut seulement être annulé.',
      });
    }
    if (user.role === UserRole.PARENT && existing.status === ReservationStatus.SERVED) {
      throw new ConflictException({
        code: 'MEAL_ALREADY_SERVED',
        message: 'Ce repas a déjà été servi : il ne peut plus être annulé.',
      });
    }
    await this.refuseDayOver(user, existing.date);
    return this.prisma.canteenReservation.update({ where: { id }, data: { status } });
  }

  /** The canteen corrects its counts afterwards; a parent does not change what was eaten. */
  private async refuseDayOver({ role, tenantId }: AuthenticatedUser, date: Date): Promise<void> {
    if (role !== UserRole.PARENT || date >= (await this.today(tenantId!))) return;
    throw new ConflictException({
      code: 'MEAL_DAY_OVER',
      message: 'Ce jour est passé : ses repas ne peuvent plus être changés.',
    });
  }

  /** The day it is at the school, as the meals hold it. */
  private async today(tenantId: string): Promise<Date> {
    return toDateColumn(await todayAt(this.prisma, tenantId));
  }

  /**
   * The meals, each with the diet and allergies of the child and the dishes of
   * the day to check. Those of a day are all given, whatever their number: the
   * kitchen counts them. A day gone by keeps those of pupils who have left since.
   */
  async list(
    user: AuthenticatedUser,
    query: ListReservationsQueryDto,
  ): Promise<ReservationResponseDto[]> {
    const tenantId = user.tenantId!;
    const { date, classId } = query;
    const isOver = date !== undefined && new Date(date) < (await this.today(tenantId));
    const meals = await this.prisma.canteenReservation.findMany({
      where: {
        tenantId,
        ...(date ? { date: new Date(date) } : {}),
        AND: [
          await pupilFilter(this.prisma, user, query, isOver ? {} : CURRENT_STUDENT),
          ...(classId ? [{ student: { classId } }] : []),
        ],
      },
      include: { student: { select: kitchenView(tenantId) } },
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
      ...(date ? {} : { take: MEALS_WITHOUT_A_DAY }),
    });
    const watchOf = await this.watchDays(
      tenantId,
      meals.map((meal) => meal.date),
    );
    return [...meals]
      .sort((a, b) => b.date.getTime() - a.date.getTime() || compareByName(a.student, b.student))
      .map(({ student, ...meal }) => {
        const diet = dietOf(student);
        return {
          ...meal,
          studentName: fullName(student),
          className: student.class?.name ?? (student.classroom || null),
          ...diet,
          warnings: watchOf(meal.date)(diet.allergies.map(({ text }) => text)),
        };
      });
  }

  /** Reads the menus once, then tells which dishes of a day a pupil should not be given. */
  private async watchDays(
    tenantId: string,
    dates: Date[],
  ): Promise<(date: Date) => ReturnType<typeof allergenWatch>> {
    const days = [...new Set(dates.map((date) => date.getTime()))].map((time) => new Date(time));
    const servedOn = await dishesServedOn(this.prisma, tenantId, days);
    const byDay = new Map(days.map((day) => [day.getTime(), allergenWatch(servedOn(day))]));
    return (date) => byDay.get(date.getTime()) ?? (() => []);
  }

  /**
   * Meals of the period per day and per diet. A diet counts for each meal its
   * pupil takes, so both add up to the same number; no diet in force is STANDARD.
   * Whoever has left takes no meal to come, but those they had stay counted.
   */
  async stats(tenantId: string, from: string, to: string): Promise<CanteenStatsResponseDto> {
    const where: Prisma.CanteenReservationWhereInput = {
      tenantId,
      date: { gte: new Date(from), lte: new Date(to) },
      status: { in: [ReservationStatus.RESERVED, ReservationStatus.SERVED] },
      OR: [{ date: { lt: await this.today(tenantId) } }, { student: CURRENT_STUDENT }],
    };
    const [perDay, perPupil, plans] = await Promise.all([
      this.prisma.canteenReservation.groupBy({
        by: ['date'],
        where,
        _count: true,
        orderBy: { date: 'asc' },
      }),
      this.prisma.canteenReservation.groupBy({ by: ['studentId'], where, _count: true }),
      this.prisma.mealPlan.findMany({
        where: { tenantId, active: true, deletedAt: null },
        select: { studentId: true, regime: true },
      }),
    ]);
    const regimeOf = new Map(plans.map((plan) => [plan.studentId, plan.regime]));
    const meals = Object.values(MealRegime).map((regime) => ({
      regime,
      count: perPupil
        .filter(({ studentId }) => (regimeOf.get(studentId) ?? MealRegime.STANDARD) === regime)
        .reduce((sum, { _count }) => sum + _count, 0),
    }));
    return {
      perDay: perDay.map(({ date, _count }) => ({ date, count: _count })),
      regimes: meals.filter(({ count }) => count > 0).sort((a, b) => b.count - a.count),
    };
  }
}
