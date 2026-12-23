import { ConflictException } from '@nestjs/common';
import { type Class, Prisma } from '@prisma/client';

/** What makes a class unique in its school. */
export type ClassKey = Pick<Class, 'tenantId' | 'schoolYear' | 'name'>;

type Db = Pick<Prisma.TransactionClient, 'class'>;

const DELETED_MARK = '(supprimée';

/**
 * The name a deleted class keeps in the history. The unique key also covers
 * deleted rows: under its own name, it would forbid that name for the whole year.
 */
export async function retiredName(
  db: Db,
  { tenantId, schoolYear, name }: ClassKey,
): Promise<string> {
  const before = await db.class.count({
    where: { tenantId, schoolYear, name: { startsWith: `${name} ${DELETED_MARK}` } },
  });
  return before === 0 ? `${name} ${DELETED_MARK})` : `${name} ${DELETED_MARK} ${before + 1})`;
}

/** Takes the name back from a class deleted before deletion did it. */
export async function releaseName(db: Db, key: ClassKey): Promise<void> {
  const { tenantId, schoolYear, name } = key;
  const hidden = await db.class.findFirst({
    where: { tenantId, schoolYear, name, deletedAt: { not: null } },
    select: { id: true },
  });
  if (!hidden) return;
  await db.class.update({
    where: { id: hidden.id },
    data: { name: await retiredName(db, key) },
  });
}

/** Runs a write that gives a class its name; a name already taken is a 409 that says so. */
export async function withFreeName<T>(key: ClassKey, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({
        code: 'CLASS_ALREADY_EXISTS',
        message: `Une classe « ${key.name} » existe déjà pour l'année ${key.schoolYear}.`,
      });
    }
    throw error;
  }
}
