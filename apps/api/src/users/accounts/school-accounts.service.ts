import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../common/prisma/prisma.service';
import { isSchoolAccountRole, type SchoolAccountRole } from './school-account.roles';
import { generateTemporaryPassword } from './temporary-password';
import { WelcomeMailService } from './welcome-mail.service';

const DEFAULT_BCRYPT_ROUNDS = 12;
const UNIQUE_VIOLATION = 'P2002';

const ACCOUNT_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  createdAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

/** What a school administrator sees of an account: never the password hash. */
export type SchoolAccount = Prisma.UserGetPayload<{ select: typeof ACCOUNT_SELECT }>;

export interface NewSchoolAccount {
  role: SchoolAccountRole;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
}

export interface SchoolAccountChanges {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  /** false closes the account, true reopens it. */
  isActive?: boolean;
}

/** `tempPassword` leaves the server here and nowhere else. */
export type CreatedSchoolAccount = SchoolAccount & { tempPassword: string };

/** How each role is named to the administrator who adds or looks up somebody. */
const ACCOUNT_LABELS: Partial<Record<UserRole, string>> = {
  [UserRole.TEACHER]: 'un compte enseignant',
  [UserRole.STAFF]: 'un compte du personnel',
  [UserRole.PARENT]: 'un compte parent',
  [UserRole.SCHOOL_ADMIN]: 'un compte de direction',
};

/**
 * The one place where a school opens, edits and closes the accounts of its
 * teachers, staff and parents. Every query names the tenant: an account of
 * another school is simply not found.
 */
@Injectable()
export class SchoolAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly welcomeMail: WelcomeMailService,
  ) {}

  list(
    tenantId: string,
    role: SchoolAccountRole,
    options: { includeInactive?: boolean } = {},
  ): Promise<SchoolAccount[]> {
    return this.prisma.user.findMany({
      where: { tenantId, role, ...(options.includeInactive ? {} : { deletedAt: null }) },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: ACCOUNT_SELECT,
    });
  }

  /** Opens an account the person can use at once, and tells them by e-mail. */
  async create(tenantId: string, input: NewSchoolAccount): Promise<CreatedSchoolAccount> {
    const email = input.email.trim().toLowerCase();
    await this.assertEmailAvailable(tenantId, email);

    const tempPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(
      tempPassword,
      this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS),
    );
    const account = await this.insert({
      id: createId(),
      tenantId,
      role: input.role,
      email,
      passwordHash,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      phone: input.phone?.trim() || null,
      emailVerifiedAt: new Date(),
    });

    this.welcomeMail.schedule(tenantId, [account]);
    return { ...account, tempPassword };
  }

  async update(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
    changes: SchoolAccountChanges,
  ): Promise<SchoolAccount> {
    await this.assertExists(tenantId, role, id);
    return this.prisma.user.update({
      where: { id },
      data: {
        firstName: changes.firstName?.trim(),
        lastName: changes.lastName?.trim(),
        phone: changes.phone === undefined ? undefined : changes.phone?.trim() || null,
        ...(changes.isActive === false && { deletedAt: new Date() }),
        ...(changes.isActive === true && { deletedAt: null }),
      },
      select: ACCOUNT_SELECT,
    });
  }

  async deactivate(tenantId: string, role: SchoolAccountRole, id: string): Promise<void> {
    await this.update(tenantId, role, id, { isActive: false });
  }

  private async assertExists(tenantId: string, role: SchoolAccountRole, id: string): Promise<void> {
    const account = await this.prisma.user.findFirst({
      where: { id, tenantId, role },
      select: { id: true },
    });
    if (!account) {
      throw new NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: 'Compte introuvable.' });
    }
  }

  private async assertEmailAvailable(tenantId: string, email: string): Promise<void> {
    const holder = await this.prisma.user.findFirst({
      where: { tenantId, email },
      select: { id: true, role: true, deletedAt: true },
    });
    if (!holder) return;

    const label = ACCOUNT_LABELS[holder.role] ?? 'un compte';
    if (!holder.deletedAt) throw emailAlreadyUsed(label);

    const wayOut = isSchoolAccountRole(holder.role)
      ? "Réactivez-le au lieu d'en créer un nouveau."
      : 'Contactez le support pour le rouvrir.';
    throw new ConflictException({
      code: 'ACCOUNT_DEACTIVATED',
      message: `Cette adresse e-mail appartient à ${label} désactivé. ${wayOut}`,
      accountId: holder.id,
      role: holder.role,
    });
  }

  /**
   * Two administrators can add the same person at the same moment: both pass
   * the lookup, and the unique index settles it. No query may follow a
   * violation — it has aborted the transaction the request runs in.
   */
  private async insert(data: Prisma.UserUncheckedCreateInput): Promise<SchoolAccount> {
    try {
      return await this.prisma.user.create({ data, select: ACCOUNT_SELECT });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === UNIQUE_VIOLATION) {
        throw emailAlreadyUsed('un compte');
      }
      throw err;
    }
  }
}

function emailAlreadyUsed(label: string): ConflictException {
  return new ConflictException({
    code: 'EMAIL_ALREADY_USED',
    message: `Cette adresse e-mail est déjà utilisée par ${label} de votre école.`,
  });
}
