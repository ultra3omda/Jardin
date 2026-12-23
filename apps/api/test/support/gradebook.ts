/**
 * Builds the gradebook of a test school directly in the database: classes,
 * pupils, terms, subjects, tests and grades. Terms are placed around today, so
 * that "the current term" is the real rule, not a frozen clock.
 */
import { createId } from '@paralleldrive/cuid2';
import type {
  Class,
  Evaluation,
  Grade,
  GradePeriod,
  Prisma,
  Student,
  Subject,
  User,
} from '@prisma/client';
import { schoolYearFrom, schoolYearOf } from '@ecole-saas/shared';
import type request from 'supertest';

import type { AccountsHarness } from './accounts-harness';

const DAY_MS = 86_400_000;

/** The calendar day `offset` days away from today, as the API stores days. */
export function dayFromToday(offset: number): Date {
  return new Date(new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10));
}

export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** The school year of the term that runs today, and the one before. */
export const THIS_YEAR = schoolYearOf(isoDay(dayFromToday(0)));
export const LAST_YEAR = schoolYearFrom(THIS_YEAR, -1);

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

/** Sends a request as one person and gives the answer back, whatever its status. */
export type Caller = (method: Method, path: string, body?: object) => request.Test;

export class Gradebook {
  private readonly callers = new Map<string, Caller>();

  private constructor(
    private readonly harness: AccountsHarness,
    readonly tenantId: string,
    /** The direction, author of the tests created here. */
    readonly director: User,
    /** Runs today. */
    readonly term1: GradePeriod,
    /** Not started yet, but already open: schools create the whole year in September. */
    readonly term2: GradePeriod,
    readonly term3: GradePeriod,
  ) {}

  static async open(harness: AccountsHarness): Promise<Gradebook> {
    const { id: tenantId } = await harness.createSchool({ timezone: 'Africa/Tunis' });
    const director = await harness.createAccount(tenantId, 'SCHOOL_ADMIN');
    const term = (name: string, from: number, to: number) =>
      harness.prisma.gradePeriod.create({
        data: {
          id: createId(),
          tenantId,
          name,
          schoolYear: THIS_YEAR,
          startDate: dayFromToday(from),
          endDate: dayFromToday(to),
        },
      });
    return new Gradebook(
      harness,
      tenantId,
      director,
      await term('Trimestre 1', -30, 30),
      await term('Trimestre 2', 45, 100),
      await term('Trimestre 3', 110, 170),
    );
  }

  /** Tests and report cards hold on to their subject and term: they must go before the school. */
  async clear(): Promise<void> {
    await this.prisma.bulletin.deleteMany({ where: { tenantId: this.tenantId } });
    await this.prisma.evaluation.deleteMany({ where: { tenantId: this.tenantId } });
  }

  private get prisma() {
    return this.harness.prisma;
  }

  /** Calls the API as this person, signed in once for the whole spec. */
  async as(user: User): Promise<Caller> {
    const known = this.callers.get(user.id);
    if (known) return known;
    const { accessToken } = await this.harness.login(user);
    const caller: Caller = (method, path, body) =>
      this.harness.http[method](`/api/${path}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(body);
    this.callers.set(user.id, caller);
    return caller;
  }

  /** What was recorded about one kind of thing, oldest first. */
  async trail(
    resource: string,
  ): Promise<{ action: string; userId: string | null; metadata: unknown }[]> {
    return this.prisma.auditLog.findMany({
      where: { tenantId: this.tenantId, resource },
      select: { action: true, userId: true, metadata: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  close(term: Pick<GradePeriod, 'id'>): Promise<GradePeriod> {
    return this.prisma.gradePeriod.update({ where: { id: term.id }, data: { isClosed: true } });
  }

  addTerm(data: Partial<Prisma.GradePeriodUncheckedCreateInput> = {}): Promise<GradePeriod> {
    return this.prisma.gradePeriod.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        name: 'Trimestre 3',
        schoolYear: LAST_YEAR,
        startDate: dayFromToday(-250),
        endDate: dayFromToday(-180),
        ...data,
      },
    });
  }

  addClass(name: string, schoolYear = THIS_YEAR): Promise<Class> {
    return this.prisma.class.create({
      data: { id: createId(), tenantId: this.tenantId, name, level: 'CP', schoolYear },
    });
  }

  addSubject(name: string, coefficient = 1): Promise<Subject> {
    return this.prisma.subject.create({
      data: { id: createId(), tenantId: this.tenantId, name, coefficient },
    });
  }

  addPupil(
    klass: Pick<Class, 'id' | 'name'> | null,
    data: Partial<Prisma.StudentUncheckedCreateInput> = {},
  ): Promise<Student> {
    return this.prisma.student.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        firstName: 'Lina',
        lastName: 'Exemple',
        dateOfBirth: new Date('2018-04-02'),
        sex: 'F',
        classId: klass?.id ?? null,
        classroom: klass?.name ?? '',
        parentEmail: this.harness.email('parent'),
        ...data,
      },
    });
  }

  /** A test marked out of 20 in the current term, unless told otherwise. */
  async addTest(
    klass: Pick<Class, 'id'>,
    subject: Pick<Subject, 'id'>,
    data: Partial<Prisma.EvaluationUncheckedCreateInput> = {},
  ): Promise<Evaluation> {
    return this.prisma.evaluation.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        classId: klass.id,
        subjectId: subject.id,
        gradePeriodId: this.term1.id,
        title: 'Contrôle',
        date: dayFromToday(-3),
        maxScore: 20,
        createdById: this.director.id,
        ...data,
      },
    });
  }

  grade(test: Pick<Evaluation, 'id'>, pupil: Pick<Student, 'id'>, score: number): Promise<Grade> {
    return this.prisma.grade.create({
      data: {
        id: createId(),
        tenantId: this.tenantId,
        evaluationId: test.id,
        studentId: pupil.id,
        score,
      },
    });
  }

  async addParentOf(...pupils: Pick<Student, 'id'>[]): Promise<User> {
    const parent = await this.harness.createAccount(this.tenantId, 'PARENT');
    for (const pupil of pupils) {
      await this.prisma.parentStudent.create({
        data: {
          id: createId(),
          tenantId: this.tenantId,
          parentUserId: parent.id,
          studentId: pupil.id,
          relationType: 'MOTHER',
        },
      });
    }
    return parent;
  }

  /** A teacher of the school, in charge of these subjects in these classes. */
  async addTeacher(...charges: { klass: Pick<Class, 'id'>; subject: string }[]): Promise<User> {
    const teacher = await this.harness.createAccount(this.tenantId, 'TEACHER');
    for (const { klass, subject } of charges) {
      await this.prisma.classTeacher.create({
        data: {
          id: createId(),
          tenantId: this.tenantId,
          classId: klass.id,
          teacherUserId: teacher.id,
          subject,
        },
      });
    }
    return teacher;
  }
}
