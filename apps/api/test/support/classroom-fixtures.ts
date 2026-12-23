/**
 * Classes, pupils and family links for the specs of what teachers record in
 * class (attendance, journal, activities, observations, homework, discipline).
 * Everything belongs to a school of the harness, which removes it at the end.
 */
import { createId } from '@paralleldrive/cuid2';
import {
  RelationType,
  Sex,
  type Class,
  type Notification,
  type Prisma,
  type Student,
} from '@prisma/client';
import type request from 'supertest';

import type { AccountsHarness } from './accounts-harness';

export const SCHOOL_YEAR = '2026-2027';

export class ClassroomFixtures {
  constructor(
    private readonly harness: AccountsHarness,
    readonly tenantId: string,
  ) {}

  createClass(
    name: string,
    overrides: Partial<Prisma.ClassUncheckedCreateInput> = {},
  ): Promise<Class> {
    return this.harness.prisma.class.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        name,
        level: 'CP',
        schoolYear: SCHOOL_YEAR,
        ...overrides,
      },
    });
  }

  createPupil(
    { id: classId, name: classroom }: Pick<Class, 'id' | 'name'>,
    overrides: Partial<Prisma.StudentUncheckedCreateInput> = {},
  ): Promise<Student> {
    return this.harness.prisma.student.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        firstName: 'Lina',
        lastName: 'Ben Ali',
        dateOfBirth: new Date('2020-02-02'),
        sex: Sex.F,
        classId,
        classroom,
        parentEmail: this.harness.email('contact'),
        ...overrides,
      },
    });
  }

  async linkParent(parentUserId: string, ...studentIds: string[]): Promise<void> {
    await this.harness.prisma.parentStudent.createMany({
      data: studentIds.map((studentId) => ({
        id: createId(),
        tenantId: this.tenantId,
        parentUserId,
        studentId,
        relationType: RelationType.MOTHER,
      })),
    });
  }

  async assignTeacher(teacherUserId: string, classId: string): Promise<void> {
    await this.harness.prisma.classTeacher.create({
      data: { id: createId(), tenantId: this.tenantId, classId, teacherUserId, subject: 'Général' },
    });
  }

  /**
   * Removes the pupils with everything recorded about them. To do before the
   * harness stops: a record holds on to the account that wrote it.
   */
  async removePupils(): Promise<void> {
    await this.harness.prisma.student.deleteMany({ where: { tenantId: this.tenantId } });
  }

  /** What the bell of an account shows, oldest first. */
  noticesOf(userId: string): Promise<Notification[]> {
    return this.harness.prisma.notification.findMany({
      where: { tenantId: this.tenantId, userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Waits until an account has received that many notices, all in all. */
  async noticesReach(userId: string, count: number): Promise<Notification[]> {
    return this.harness.eventually(
      () => this.noticesOf(userId),
      (notices) => notices.length >= count,
    );
  }

  /** Waits until each of them has been told something: notices leave in no given order. */
  async allTold(...users: { id: string }[]): Promise<void> {
    await Promise.all(users.map(({ id }) => this.noticesReach(id, 1)));
  }
}

/** Signs a request for the holder of a token. */
export function as(token: string, req: request.Test): request.Test {
  return req.set('Authorization', `Bearer ${token}`);
}
