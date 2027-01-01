import { isoDateIn, matchesSearch, missingFromEmployeeFile } from '@ecole-saas/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type EmployeeFile, Prisma } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../../attendance/classroom/calendar-day';
import { schoolOf } from '../../attendance/classroom/school-checks';
import { timeZoneOf } from '../../attendance/classroom/school-clock';
import { waitForTurn } from '../../attendance/classroom/turn';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { inOrder, pageOfIds } from '../../student-health/shared/list-page';
import { EMPLOYEE, employeeFields, ON_THE_PAYROLL } from '../employee';
import { assertHrAdmin, type HrAuthor, isHrAdmin } from '../hr-access';
import { REFUSAL } from '../hr-refusals';
import type {
  EmployeeFileDto,
  EmployeeFileSummaryDto,
  ListEmployeeFilesDto,
  ListEmployeeFilesQueryDto,
  UpdateEmployeeFileDto,
} from './employee-file.dto';

type Db = Pick<Prisma.TransactionClient, 'user'>;
type Terms = Omit<EmployeeFile, 'id' | 'tenantId' | 'userId' | 'createdAt' | 'updatedAt'>;

const PERSON = {
  id: true,
  ...EMPLOYEE.select,
  employeeFile: true,
} satisfies Prisma.UserSelect;
type Person = Prisma.UserGetPayload<{ select: typeof PERSON }>;

/** The file of somebody nobody has written about yet: what its columns hold by themselves. */
const BLANK: Terms = {
  idCardNumber: null,
  cnssNumber: null,
  insuredName: null,
  birthDate: null,
  address: null,
  hireDate: null,
  jobTitle: null,
  category: null,
  isHeadOfFamily: false,
  dependentChildren: 0,
  studentChildren: 0,
  disabledChildren: 0,
  familyProofsOn: null,
  taxRegime: 'SCALE',
  paymentMode: null,
  rib: null,
};

/** The work is told in the trace of a change; who the person is, their family and their account are only named. */
const TRACED = ['hireDate', 'jobTitle', 'category', 'taxRegime', 'paymentMode'] as const;
const NAMED = [
  'idCardNumber',
  'cnssNumber',
  'insuredName',
  'birthDate',
  'address',
  'isHeadOfFamily',
  'dependentChildren',
  'studentChildren',
  'disabledChildren',
  'familyProofsOn',
  'rib',
] as const;

const fileTurn = (userId: string): string => `employee-file:${userId}`;

/** What the law asks the school to know of each employee. The direction writes it; they read their own. */
@Injectable()
export class EmployeeFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Those who work at the school by name, then those who left: their papers are still to be made. */
  async list(
    query: ListEmployeeFilesQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListEmployeeFilesDto> {
    assertHrAdmin(user);
    const everybody = { tenantId: schoolOf(user), role: { in: ON_THE_PAYROLL } };
    const people = await this.prisma.user.findMany({
      where: everybody,
      select: { id: true, firstName: true, lastName: true },
      orderBy: [
        { deletedAt: { sort: 'asc', nulls: 'first' } },
        { lastName: 'asc' },
        { firstName: 'asc' },
        { id: 'asc' },
      ],
    });
    const search = query.search?.trim();
    // Matched here rather than in SQL: ILIKE does not see through accents.
    const found = search
      ? people.filter((person) => matchesSearch(`${person.firstName} ${person.lastName}`, search))
      : people;
    const { ids, ...page } = pageOfIds(found, query);
    const rows = await this.prisma.user.findMany({
      where: { ...everybody, id: { in: ids } },
      select: PERSON,
    });
    return { items: inOrder(ids, rows).map(toSummary), ...page };
  }

  async read(userId: string, user: AuthenticatedUser): Promise<EmployeeFileDto> {
    // Somebody else's file is not there for an employee.
    if (!isHrAdmin(user) && userId !== user.id) {
      throw new NotFoundException(REFUSAL.EMPLOYEE_NOT_FOUND);
    }
    return toFile(await this.findOrThrow(this.prisma, userId, schoolOf(user)));
  }

  async update(
    userId: string,
    changes: UpdateEmployeeFileDto,
    { actor, meta }: HrAuthor,
  ): Promise<EmployeeFileDto> {
    assertHrAdmin(actor);
    const tenantId = schoolOf(actor);
    const data = toColumns(changes);
    await this.refuseBirthToCome(data.birthDate, tenantId);
    return this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, fileTurn(userId));
      const person = await this.findOrThrow(tx, userId, tenantId);
      const before = person.employeeFile ?? BLANK;
      const changed = describeChanges<Terms>(before, data, { show: TRACED, hide: NAMED });
      if (changed.fields.length === 0) return toFile(person);

      const employeeFile = await tx.employeeFile.upsert({
        where: { userId, tenantId },
        create: { id: createId(), tenantId, userId, ...data },
        update: data,
      });
      const metadata = { employeeId: userId, ...changed };
      await this.audit.record(
        { action: 'employee_file.updated', resource: 'employee_file', metadata },
        actor,
        meta,
        tx,
      );
      return toFile({ ...person, employeeFile });
    });
  }

  private async findOrThrow(db: Db, userId: string, tenantId: string): Promise<Person> {
    const person = await db.user.findFirst({
      where: { id: userId, tenantId, role: { in: ON_THE_PAYROLL } },
      select: PERSON,
    });
    if (!person) throw new NotFoundException(REFUSAL.EMPLOYEE_NOT_FOUND);
    return person;
  }

  private async refuseBirthToCome(day: Date | null | undefined, tenantId: string): Promise<void> {
    if (!day) return;
    const today = isoDateIn(await timeZoneOf(this.prisma, tenantId), new Date());
    if (fromDateColumn(day) >= today) throw new BadRequestException(REFUSAL.BIRTH_DATE_TO_COME);
  }
}

const DAYS = ['birthDate', 'hireDate', 'familyProofsOn'] as const;

function toColumns(changes: UpdateEmployeeFileDto): Partial<Terms> {
  const days = DAYS.flatMap((field) => {
    const day = changes[field];
    return day === undefined ? [] : [[field, day && toDateColumn(day)]];
  });
  const { birthDate: _birth, hireDate: _hired, familyProofsOn: _proofs, ...rest } = changes;
  return { ...rest, ...(Object.fromEntries(days) as Partial<Terms>) };
}

function toSummary({ id, role, employeeFile, ...person }: Person): EmployeeFileSummaryDto {
  const file = employeeFile ?? BLANK;
  return {
    userId: id,
    ...employeeFields({ role, ...person }),
    role,
    jobTitle: file.jobTitle,
    missing: missingFromEmployeeFile(file),
  };
}

const writtenDay = (day: Date | null): string | null => day && fromDateColumn(day);

/** What the file says, as it is read by the direction, by its owner and in the export of their data. */
export function termsOfFile(file: Terms) {
  const { birthDate, hireDate, familyProofsOn } = file;
  return {
    idCardNumber: file.idCardNumber,
    cnssNumber: file.cnssNumber,
    insuredName: file.insuredName,
    birthDate: writtenDay(birthDate),
    address: file.address,
    hireDate: writtenDay(hireDate),
    jobTitle: file.jobTitle,
    category: file.category,
    isHeadOfFamily: file.isHeadOfFamily,
    dependentChildren: file.dependentChildren,
    studentChildren: file.studentChildren,
    disabledChildren: file.disabledChildren,
    familyProofsOn: writtenDay(familyProofsOn),
    taxRegime: file.taxRegime,
    paymentMode: file.paymentMode,
    rib: file.rib,
  };
}

const toFile = (person: Person): EmployeeFileDto => ({
  ...toSummary(person),
  ...termsOfFile(person.employeeFile ?? BLANK),
});
