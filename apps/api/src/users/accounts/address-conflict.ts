import { ConflictException } from '@nestjs/common';
import { Prisma, UserRole, type User } from '@prisma/client';

import { isSchoolAccountRole } from './school-account.roles';

const UNIQUE_VIOLATION = 'P2002';
const SOMEBODY = 'un compte';

/** How each role is named to the administrator who adds or looks up somebody. */
const ACCOUNT_LABELS: Partial<Record<UserRole, string>> = {
  [UserRole.TEACHER]: 'un compte enseignant',
  [UserRole.STAFF]: 'un compte du personnel',
  [UserRole.PARENT]: 'un compte parent',
  [UserRole.SCHOOL_ADMIN]: 'un compte de direction',
};

/** An address belongs to one account of a school, a closed one included. */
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
  const label = ACCOUNT_LABELS[holder.role] ?? SOMEBODY;
  throw holder.deletedAt ? accountDeactivated(holder, label) : emailAlreadyUsed(label);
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
      throw emailAlreadyUsed(SOMEBODY);
    }
    throw err;
  }
}

function accountDeactivated({ id, role }: Pick<User, 'id' | 'role'>, label: string) {
  const wayOut = isSchoolAccountRole(role)
    ? "Réactivez-le au lieu d'en créer un nouveau."
    : 'Contactez le support pour le rouvrir.';
  return new ConflictException({
    code: 'ACCOUNT_DEACTIVATED',
    message: `Cette adresse e-mail appartient à ${label} désactivé. ${wayOut}`,
    accountId: id,
    role,
  });
}

function emailAlreadyUsed(label: string): ConflictException {
  return new ConflictException({
    code: 'EMAIL_ALREADY_USED',
    message: `Cette adresse e-mail est déjà utilisée par ${label} de votre école.`,
  });
}
