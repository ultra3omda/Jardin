import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { type TimeSlot, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { TimetableService } from './timetable.service';

/** Overlaps are checked against a real database in `test/timetable.e2e-spec.ts`. */

const direction: AuthenticatedUser = {
  id: 'u_admin',
  email: 'admin@demo.fr',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};
const otherSchool: AuthenticatedUser = { ...direction, id: 'u_admin_b', tenantId: 't2' };
const nobody: AuthenticatedUser = { ...direction, tenantId: null };

const LESSON: TimeSlot = {
  id: 'ts_1',
  tenantId: 't1',
  classId: 'cls_1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Mathématiques',
  teacherUserId: null,
  room: null,
  createdAt: new Date('2026-09-01T08:00:00Z'),
  updatedAt: new Date('2026-09-01T08:00:00Z'),
};
const NEW_LESSON = {
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Mathématiques',
};
const THIS_YEAR = { schoolYear: '2026-2027' };

function fakeDatabase() {
  const timeSlot = {
    create: vi.fn().mockResolvedValue(LESSON),
    // First the lesson itself, then whatever stands in its way: nothing here.
    findFirst: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue(LESSON),
    delete: vi.fn().mockResolvedValue(LESSON),
  };
  const database = {
    timeSlot,
    class: { findFirst: vi.fn().mockResolvedValue(THIS_YEAR) },
    user: { findFirst: vi.fn().mockResolvedValue({ role: UserRole.TEACHER }) },
    // Its turn comes at once.
    $executeRaw: vi.fn(),
    $transaction: vi.fn((work: (tx: unknown) => Promise<unknown>) => work(database)),
  };
  return database;
}

describe('TimetableService', () => {
  let database: ReturnType<typeof fakeDatabase>;
  let service: TimetableService;

  beforeEach(() => {
    database = fakeDatabase();
    service = new TimetableService(
      database as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditTrailService,
    );
  });

  describe('addLesson', () => {
    it('adds a lesson, without a teacher or a room when none is given', async () => {
      const created = await service.addLesson('cls_1', NEW_LESSON, direction);

      expect(created.id).toBe('ts_1');
      expect(database.timeSlot.create.mock.calls[0]?.[0].data).toMatchObject({
        ...NEW_LESSON,
        tenantId: 't1',
        classId: 'cls_1',
        teacherUserId: null,
        room: null,
      });
    });

    it('needs a school', async () => {
      await expect(service.addLesson('cls_1', NEW_LESSON, nobody)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('looks for the class in the school of the caller', async () => {
      database.class.findFirst.mockResolvedValueOnce(null);

      await expect(service.addLesson('cls_1', NEW_LESSON, otherSchool)).rejects.toThrow(
        NotFoundException,
      );
      expect(database.class.findFirst.mock.calls[0]?.[0].where).toMatchObject({ tenantId: 't2' });
      expect(database.timeSlot.create).not.toHaveBeenCalled();
    });

    it.each(['08:00', '09:00'])('refuses a lesson from 09:00 to %s', async (periodEnd) => {
      const backwards = { ...NEW_LESSON, periodStart: '09:00', periodEnd };

      await expect(service.addLesson('cls_1', backwards, direction)).rejects.toMatchObject({
        response: { code: 'INVALID_TIME_RANGE' },
      });
      expect(database.timeSlot.create).not.toHaveBeenCalled();
    });

    it('refuses an unknown teacher', async () => {
      database.user.findFirst.mockResolvedValueOnce(null);
      const lesson = { ...NEW_LESSON, teacherUserId: 'u_nobody' };

      await expect(service.addLesson('cls_1', lesson, direction)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses somebody who does not teach', async () => {
      database.user.findFirst.mockResolvedValueOnce({ role: UserRole.STAFF });
      const lesson = { ...NEW_LESSON, teacherUserId: 'u_staff' };

      await expect(service.addLesson('cls_1', lesson, direction)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('changeLesson', () => {
    beforeEach(() => {
      // Read once to know whose turn to wait for, and again once it has come.
      const lesson = { ...LESSON, class: THIS_YEAR };
      database.timeSlot.findFirst.mockResolvedValueOnce(lesson).mockResolvedValueOnce(lesson);
    });

    it('writes what was sent and nothing else', async () => {
      await service.changeLesson('ts_1', { room: 'Salle 12' }, direction);

      const written = database.timeSlot.update.mock.calls[0]?.[0].data as Partial<TimeSlot>;
      expect(written.room).toBe('Salle 12');
      expect(written.subject).toBeUndefined();
      expect(written.dayOfWeek).toBeUndefined();
      expect(written.teacherUserId).toBeUndefined();
    });

    it('compares a new end with the start that did not change', async () => {
      await expect(
        service.changeLesson('ts_1', { periodEnd: '07:00' }, direction),
      ).rejects.toMatchObject({ response: { code: 'INVALID_TIME_RANGE' } });
      expect(database.timeSlot.update).not.toHaveBeenCalled();
    });

    it('accepts a new end alone', async () => {
      database.timeSlot.update.mockResolvedValueOnce({ ...LESSON, periodEnd: '10:00' });

      const changed = await service.changeLesson('ts_1', { periodEnd: '10:00' }, direction);

      expect(changed.periodEnd).toBe('10:00');
    });
  });

  it.each([
    ['changes', () => service.changeLesson('ts_1', { subject: 'Volé' }, otherSchool)],
    ['deletes', () => service.removeLesson('ts_1', otherSchool)],
  ])('never %s a lesson of another school', async (_, act) => {
    await expect(act()).rejects.toThrow(NotFoundException);

    expect(database.timeSlot.findFirst.mock.calls[0]?.[0].where).toMatchObject({ tenantId: 't2' });
    expect(database.timeSlot.update).not.toHaveBeenCalled();
    expect(database.timeSlot.delete).not.toHaveBeenCalled();
  });

  it('deletes a lesson of the school', async () => {
    database.timeSlot.findFirst.mockResolvedValueOnce(LESSON);

    await service.removeLesson('ts_1', direction);

    expect(database.timeSlot.delete).toHaveBeenCalledWith({ where: { id: 'ts_1' } });
  });
});
