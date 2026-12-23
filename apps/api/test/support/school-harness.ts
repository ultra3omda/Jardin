/**
 * A school with its people, for the specs about pupils, families, classes and
 * timetables. Rows are written straight into the test database; everything the
 * specs check goes through the API.
 */
import { currentSchoolYear } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import {
  type AuditLog,
  type Class,
  type ParentStudent,
  type Prisma,
  RelationType,
  Sex,
  type Student,
  type Tenant,
  type User,
  UserRole,
} from '@prisma/client';

import type { PrismaService } from '../../src/common/prisma/prisma.service';
import { AccountsHarness } from './accounts-harness';

/** Somebody signed in. */
export interface Account {
  user: User;
  token: string;
}

type Verb = 'get' | 'post' | 'patch' | 'delete';

export class SchoolHarness {
  private constructor(readonly accounts: AccountsHarness) {}

  static async start(name: string): Promise<SchoolHarness> {
    return new SchoolHarness(await AccountsHarness.start(name));
  }

  async stop(): Promise<void> {
    // These rows hold on to the people and the subjects that `accounts` removes.
    const tenant = { slug: { startsWith: this.accounts.scope } };
    await this.prisma.evaluation.deleteMany({ where: { tenant } });
    await this.prisma.attendance.deleteMany({ where: { tenant } });
    await this.accounts.stop();
  }

  get prisma(): PrismaService {
    return this.accounts.prisma;
  }

  openSchool(overrides: Partial<Prisma.TenantUncheckedCreateInput> = {}): Promise<Tenant> {
    return this.accounts.createSchool(overrides);
  }

  async account(
    school: Tenant,
    role: UserRole,
    overrides: Partial<Prisma.UserUncheckedCreateInput> = {},
  ): Promise<Account> {
    const user = await this.accounts.createAccount(school.id, role, overrides);
    return { user, token: (await this.accounts.login(user)).accessToken };
  }

  /** Requests made by somebody signed in: `as(parent).get('/api/students')`. */
  as({ token }: Account) {
    const send = (verb: Verb) => (path: string) =>
      this.accounts.http[verb](path).set('Authorization', `Bearer ${token}`);
    return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
  }

  addClass(school: Tenant, data: Partial<Prisma.ClassUncheckedCreateInput> = {}): Promise<Class> {
    return this.prisma.class.create({
      data: {
        id: createId(),
        tenantId: school.id,
        name: 'CP-A',
        level: 'CP',
        schoolYear: currentSchoolYear(),
        ...data,
      },
    });
  }

  /** A pupil, without any parent. `classroom` follows the class unless the spec says otherwise. */
  addPupil(
    school: Tenant,
    schoolClass: Pick<Class, 'id' | 'name'> | null,
    data: Partial<Prisma.StudentUncheckedCreateInput> = {},
  ): Promise<Student> {
    return this.prisma.student.create({
      data: {
        id: createId(),
        tenantId: school.id,
        firstName: 'Adam',
        lastName: 'Ben Salem',
        dateOfBirth: new Date('2018-02-03'),
        sex: Sex.M,
        classId: schoolClass?.id ?? null,
        classroom: schoolClass?.name ?? '',
        parentEmail: '',
        ...data,
      },
    });
  }

  linkParent(
    parent: Account,
    pupil: Pick<Student, 'id' | 'tenantId'>,
    data: Partial<Prisma.ParentStudentUncheckedCreateInput> = {},
  ): Promise<ParentStudent> {
    return this.prisma.parentStudent.create({
      data: {
        id: createId(),
        tenantId: pupil.tenantId,
        parentUserId: parent.user.id,
        studentId: pupil.id,
        relationType: RelationType.MOTHER,
        ...data,
      },
    });
  }

  async assignTeacher(
    teacher: Account,
    schoolClass: Pick<Class, 'id' | 'tenantId'>,
    subject = 'Français',
  ): Promise<void> {
    await this.prisma.classTeacher.create({
      data: {
        id: createId(),
        tenantId: schoolClass.tenantId,
        classId: schoolClass.id,
        teacherUserId: teacher.user.id,
        subject,
      },
    });
  }

  /** What the audit trail kept, oldest first, for actions starting with `prefix`. */
  traces(school: Tenant, prefix: string): Promise<AuditLog[]> {
    return this.prisma.auditLog.findMany({
      where: { tenantId: school.id, action: { startsWith: prefix } },
      orderBy: { createdAt: 'asc' },
    });
  }
}
