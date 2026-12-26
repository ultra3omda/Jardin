import type { Prisma } from '@prisma/client';

/**
 * The names of people of a school, by id: a payment, a till or an expense only
 * holds the id of whoever wrote it. Those who have left since keep their name.
 */
export async function namesOf(
  db: Pick<Prisma.TransactionClient, 'user'>,
  tenantId: string,
  ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, string>> {
  const known = [...new Set(ids.flatMap((id) => id ?? []))];
  if (known.length === 0) return new Map();
  const people = await db.user.findMany({
    where: { tenantId, id: { in: known } },
    select: { id: true, firstName: true, lastName: true },
  });
  return new Map(
    people.map(({ id, firstName, lastName }) => [id, `${firstName} ${lastName}`.trim()]),
  );
}
