/**
 * A school for the health, canteen, transport and safety specs: its direction,
 * its staff, one parent with a child, and a pupil of another family in the same
 * class. Built on the accounts harness, which removes everything afterwards.
 */
import { createId } from '@paralleldrive/cuid2';
import { RelationType, Sex, UserRole, type Prisma, type Student } from '@prisma/client';
import type request from 'supertest';

import type { AccountsHarness } from './accounts-harness';

/** Someone signed in, calling the API. */
export class Caller {
  private constructor(
    private readonly harness: AccountsHarness,
    private readonly accessToken: string,
    readonly id: string,
    readonly email: string,
  ) {}

  static async signIn(harness: AccountsHarness, tenantId: string, role: UserRole): Promise<Caller> {
    const account = await harness.createAccount(tenantId, role);
    const { accessToken } = await harness.login(account);
    return new Caller(harness, accessToken, account.id, account.email);
  }

  get(path: string): request.Test {
    return this.signed(this.harness.http.get(`/api${path}`));
  }

  post(path: string, body: object): request.Test {
    return this.signed(this.harness.http.post(`/api${path}`)).send(body);
  }

  patch(path: string, body: object): request.Test {
    return this.signed(this.harness.http.patch(`/api${path}`)).send(body);
  }

  upload(path: string, file: Buffer, filename: string): request.Test {
    return this.signed(this.harness.http.post(`/api${path}`)).attach('file', file, filename);
  }

  delete(path: string): request.Test {
    return this.signed(this.harness.http.delete(`/api${path}`));
  }

  private signed(call: request.Test): request.Test {
    return call.set('Authorization', `Bearer ${this.accessToken}`);
  }
}

export interface CareSchool {
  tenantId: string;
  classId: string;
  direction: Caller;
  staff: Caller;
  parent: Caller;
  /** The parent's child. */
  child: Student;
  /** Same class, another family. */
  classmate: Student;
}

export async function openCareSchool(harness: AccountsHarness): Promise<CareSchool> {
  const { id: tenantId } = await harness.createSchool();
  const direction = await Caller.signIn(harness, tenantId, UserRole.SCHOOL_ADMIN);
  const staff = await Caller.signIn(harness, tenantId, UserRole.STAFF);
  const parent = await Caller.signIn(harness, tenantId, UserRole.PARENT);

  const { id: classId } = await harness.prisma.class.create({
    data: { id: createId(), tenantId, name: 'CP Jasmin', level: 'CP', schoolYear: '2026-2027' },
  });
  const child = await createPupil(harness, tenantId, {
    firstName: 'Élyès',
    lastName: 'Zouari',
    classId,
  });
  const classmate = await createPupil(harness, tenantId, {
    firstName: 'Nour',
    lastName: 'Ayari',
    classId,
  });
  await linkParent(harness, tenantId, parent, child);

  return { tenantId, classId, direction, staff, parent, child, classmate };
}

/** Closes the harness, after removing the rows that keep a reference to their author. */
export async function closeCareSchools(harness: AccountsHarness): Promise<void> {
  const where = { tenant: { slug: { startsWith: harness.scope } } };
  await harness.prisma.healthRecord.deleteMany({ where });
  await harness.prisma.infirmaryVisit.deleteMany({ where });
  await harness.prisma.vaccination.deleteMany({ where });
  await harness.prisma.securityIncident.deleteMany({ where });
  await harness.prisma.visitorLog.deleteMany({ where });
  await harness.prisma.safetyDrill.deleteMany({ where });
  await harness.stop();
}

export async function createPupil(
  harness: AccountsHarness,
  tenantId: string,
  overrides: Partial<Prisma.StudentUncheckedCreateInput> = {},
): Promise<Student> {
  return harness.prisma.student.create({
    data: {
      id: createId(),
      tenantId,
      firstName: 'Prénom',
      lastName: 'Nom',
      dateOfBirth: new Date('2019-05-12'),
      sex: Sex.F,
      classroom: 'CP Jasmin',
      parentEmail: harness.email('family'),
      ...overrides,
    },
  });
}

export async function linkParent(
  harness: AccountsHarness,
  tenantId: string,
  parent: Pick<Caller, 'id'>,
  child: Pick<Student, 'id'>,
): Promise<void> {
  await harness.prisma.parentStudent.create({
    data: {
      id: createId(),
      tenantId,
      parentUserId: parent.id,
      studentId: child.id,
      relationType: RelationType.MOTHER,
      isPrimaryContact: true,
    },
  });
}
