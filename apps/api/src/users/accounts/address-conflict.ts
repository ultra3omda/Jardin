import { namedRefusal } from '@ecole-saas/shared';
import { ConflictException } from '@nestjs/common';
import { Prisma, type User, type UserRole } from '@prisma/client';

const UNIQUE_VIOLATION = 'P2002';

/**
 * An address belongs to one account of a school, a closed one included. The refusal says the role
 * of that account: whoever adds somebody knows then where to look.
 */
export async function assertEmailAvailable(
  db: Pick<Prisma.TransactionClient, 'user'>,
  tenantId: string,
  email: string,
): Promise<void> {
  const holder = await db.user.findFirst({
    where: { tenantId, email },
    select: { id: true, role: true, deletedAt: true },
  });
  if (!holder) return;
  throw holder.deletedAt ? accountDeactivated(holder) : emailAlreadyUsed(holder.role);
}

/**
 * Two administrators can give the same address at the same moment: both pass the lookup, and the
 * unique index settles it. No query may follow a violation — it has aborted the transaction the
 * request runs in.
 */
export async function refusingATakenAddress<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === UNIQUE_VIOLATION) {
      throw emailAlreadyUsed();
    }
    throw err;
  }
}

function accountDeactivated({ id, role }: Pick<User, 'id' | 'role'>): ConflictException {
  return new ConflictException({
    code: 'ACCOUNT_DEACTIVATED',
    message: namedRefusal('fr', 'ACCOUNT_DEACTIVATED', { role }),
    accountId: id,
    role,
  });
}

function emailAlreadyUsed(role?: UserRole): ConflictException {
  return new ConflictException({
    code: 'EMAIL_ALREADY_USED',
    message: namedRefusal('fr', 'EMAIL_ALREADY_USED', { role }),
    role,
  });
}
