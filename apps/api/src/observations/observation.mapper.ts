import { UserRole, type Observation, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { ObservationResponseDto } from './dto/observations.dto';

export const WITH_DETAILS = {
  student: { select: { firstName: true, lastName: true } },
  media: { select: { id: true, kind: true, url: true } },
} satisfies Prisma.ObservationInclude;

export type ObservationRow = Prisma.ObservationGetPayload<{ include: typeof WITH_DETAILS }>;

type Authored = Pick<Observation, 'authorId'>;

/** An observation is changed, shared and removed by who wrote it, or by the direction. */
export function canChange(user: AuthenticatedUser, { authorId }: Authored): boolean {
  if (user.role === UserRole.SCHOOL_ADMIN) return true;
  return user.role === UserRole.TEACHER && user.id === authorId;
}

/** The names of the authors, by id: an observation only holds their id. */
export async function authorsOf(
  db: Pick<Prisma.TransactionClient, 'user'>,
  tenantId: string,
  observations: readonly Authored[],
): Promise<Map<string, string>> {
  const authors = await db.user.findMany({
    where: { tenantId, id: { in: observations.map(({ authorId }) => authorId) } },
    select: { id: true, firstName: true, lastName: true },
  });
  return new Map(
    authors.map(({ id, firstName, lastName }) => [id, `${firstName} ${lastName}`.trim()]),
  );
}

export function toObservationDto(
  row: ObservationRow,
  authors: ReadonlyMap<string, string>,
  user: AuthenticatedUser,
): ObservationResponseDto {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: `${row.student.firstName} ${row.student.lastName}`,
    authorId: row.authorId,
    authorName: authors.get(row.authorId) ?? null,
    category: row.category,
    title: row.title,
    content: row.content,
    observedAt: row.observedAt,
    visibleToParent: row.visibleToParent,
    batchId: row.batchId,
    media: row.media,
    canChange: canChange(user, row),
  };
}
