import { matchesSearch } from '@ecole-saas/shared';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf, type SearchPageQueryDto } from '../student-health/shared/list-page';
import { compareByName } from '../students/student-name-search';
import { CURRENT_STUDENT } from '../students/student-roster';
import { childrenOf } from '../students/student-visibility';
import type { ContactDto, ContactsResponseDto } from './dto/messaging.dto';

/** The people of a school, in the order they are listed. */
const ROLES: UserRole[] = [
  UserRole.SCHOOL_ADMIN,
  UserRole.TEACHER,
  UserRole.STAFF,
  UserRole.PARENT,
];

/** The classes where a parent has a child today. */
const classesOfChildren = (parentUserId: string): Prisma.ClassWhereInput => ({
  deletedAt: null,
  students: { some: { ...CURRENT_STUDENT, ...childrenOf(parentUserId) } },
});

/**
 * Whom a person may start a conversation with: the direction and the teachers
 * of its children for a family, the whole school for the team. Families never
 * write to each other.
 */
export function reachableBy(reader: AuthenticatedUser): Prisma.UserWhereInput {
  if (!reader.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  const others = { tenantId: reader.tenantId, ...OPEN_ACCOUNT, id: { not: reader.id } };
  if (reader.role !== UserRole.PARENT) return { ...others, role: { in: ROLES } };
  return {
    ...others,
    OR: [
      { role: UserRole.SCHOOL_ADMIN },
      {
        role: UserRole.TEACHER,
        classAssignments: { some: { class: classesOfChildren(reader.id) } },
      },
    ],
  };
}

const contactFor = (reader: AuthenticatedUser) =>
  ({
    id: true,
    firstName: true,
    lastName: true,
    role: true,
    classAssignments: {
      where: { class: classesOfChildren(reader.id) },
      select: { class: { select: { name: true } } },
    },
    parentRelations: {
      where: { student: CURRENT_STUDENT },
      select: { student: { select: { firstName: true, lastName: true } } },
    },
  }) satisfies Prisma.UserSelect;

type Person = Prisma.UserGetPayload<{ select: ReturnType<typeof contactFor> }>;

/** The people one may write to, found by their name or by the one of their child. */
@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: SearchPageQueryDto, reader: AuthenticatedUser): Promise<ContactsResponseDto> {
    const search = query.search?.trim();
    const people = await this.prisma.user.findMany({
      where: reachableBy(reader),
      select: contactFor(reader),
    });
    // Matched here rather than in SQL: ILIKE does not see through accents.
    const found = people
      .map(toContact)
      .filter((contact) => !search || matchesSearch(wordsOf(contact), search))
      .sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || compareByName(a, b));
    const { page, pageSize, skip } = pageOf(query);
    return { items: found.slice(skip, skip + pageSize), total: found.length, page, pageSize };
  }
}

function toContact({ id, firstName, lastName, role, ...links }: Person): ContactDto {
  const about =
    role === UserRole.PARENT
      ? links.parentRelations.map(({ student }) => `${student.firstName} ${student.lastName}`)
      : links.classAssignments.map((assignment) => assignment.class.name);
  return { id, userId: id, firstName, lastName, role, about: [...new Set(about)] };
}

const wordsOf = ({ firstName, lastName, about }: ContactDto): string =>
  [firstName, lastName, ...about].join(' ');
