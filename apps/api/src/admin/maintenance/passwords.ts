import { createId } from '@paralleldrive/cuid2';
import { Locale, UserRole, type Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { normalizeEmail } from '../../users/accounts/new-account';
import { MaintenanceRefusal, type MaintenanceTools } from './tools';

const BCRYPT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 12;
/** The longest one the sign-in accepts (`LoginDto`). */
const MAX_PASSWORD_LENGTH = 128;

/**
 * Gives the director of a school a new password: every device is signed out and
 * the links sent before stop working.
 *
 * The account must already be the one of a director, and open. Turning somebody
 * else's into it, or opening one at a mistyped address, would hand the school
 * over: another director is invited from the page of the school.
 */
export async function setDirectorPassword(
  { prisma, sessions, passwordLinks, operator }: MaintenanceTools,
  { slug, email, password }: { slug: string; email: string; password: string },
): Promise<{ accountId: string }> {
  const passwordHash = await hashPassword(password);
  const school = await prisma.tenant.findFirst({
    where: { slug: slug.trim().toLowerCase(), deletedAt: null },
    select: { id: true },
  });
  if (!school) throw new MaintenanceRefusal('Aucune école ouverte ne porte cet identifiant.');

  const role = UserRole.SCHOOL_ADMIN;
  const director = await prisma.user.findFirst({
    where: { tenantId: school.id, email: normalizeEmail(email), role, deletedAt: null },
    select: { id: true, emailVerifiedAt: true },
  });
  if (!director) {
    throw new MaintenanceRefusal(
      'Aucun compte de direction ouvert à cette adresse dans cette école. Pour en ouvrir un, invitez la personne depuis la page de l’école.',
    );
  }

  const accountId = director.id;
  await sessions.closeAllWith(accountId, async (tx, at) => {
    await tx.user.update({
      where: { id: accountId, role, deletedAt: null },
      data: {
        passwordHash,
        passwordChangedAt: at,
        emailVerifiedAt: director.emailVerifiedAt ?? at,
      },
    });
    await passwordLinks.endAll(tx, accountId, at);
    await trace(tx, 'ops.tenant_admin.password_set', school.id, { accountId, role, operator });
  });
  return { accountId };
}

/**
 * Gives the platform its access back. Nobody else can open that account again, so
 * one that was closed is reopened, and one that is missing is created.
 */
export async function resetSuperAdminPassword(
  { prisma, sessions, passwordLinks, operator }: MaintenanceTools,
  { email, password }: { email: string; password: string },
): Promise<{ accountId: string; isNew: boolean }> {
  const passwordHash = await hashPassword(password);
  const address = normalizeEmail(email);
  const holders = await prisma.user.findMany({ where: { tenantId: null, email: address } });
  const owner = holders.find(({ role }) => role === UserRole.SUPER_ADMIN);
  if (!owner) {
    if (holders.length > 0) {
      throw new MaintenanceRefusal('Cette adresse est celle d’un commercial.');
    }
    return prisma.$transaction((tx) => createSuperAdmin(tx, address, passwordHash, operator));
  }

  const done = { accountId: owner.id, isNew: false };
  await sessions.closeAllWith(owner.id, async (tx, at) => {
    await tx.user.update({
      where: { id: owner.id },
      data: {
        passwordHash,
        passwordChangedAt: at,
        emailVerifiedAt: owner.emailVerifiedAt ?? at,
        deletedAt: null,
      },
    });
    await passwordLinks.endAll(tx, owner.id, at);
    await trace(tx, 'ops.super_admin.password_reset', null, { ...done, operator });
  });
  return done;
}

async function createSuperAdmin(
  tx: Prisma.TransactionClient,
  email: string,
  passwordHash: string,
  operator: string,
): Promise<{ accountId: string; isNew: boolean }> {
  const now = new Date();
  const { id } = await tx.user.create({
    data: {
      id: createId(),
      tenantId: null,
      email,
      passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      role: UserRole.SUPER_ADMIN,
      locale: Locale.fr,
      emailVerifiedAt: now,
      passwordChangedAt: now,
    },
  });
  const done = { accountId: id, isNew: true };
  await trace(tx, 'ops.super_admin.password_reset', null, { ...done, operator });
  return done;
}

/** The spaces that a copy and paste brings around a password are not part of it. */
async function hashPassword(typed: string): Promise<string> {
  const password = typed.trim();
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new MaintenanceRefusal(
      `Le mot de passe doit contenir de ${MIN_PASSWORD_LENGTH} à ${MAX_PASSWORD_LENGTH} caractères.`,
    );
  }
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Neither the password nor the address: the id of the account tells which one it is. */
async function trace(
  tx: Prisma.TransactionClient,
  action: string,
  tenantId: string | null,
  metadata: { accountId: string; operator: string; role?: UserRole; isNew?: boolean },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      id: createId(),
      action,
      resource: 'user',
      tenantId,
      userId: null,
      metadata,
    },
  });
}
