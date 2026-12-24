import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { Prisma, UserRole, type User } from '@prisma/client';

import type { Actor } from '../../appointments/appointment-changes.service';
import { LeaverAppointments } from '../../appointments/leaver-appointments.service';
import { AccountSessionsService } from '../../auth/core/account-sessions.service';
import { PasswordLinksService } from '../../auth/core/password-links.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import {
  normalizeEmail,
  prepareAccount,
  type NewSchoolAccount,
  type PreparedAccount,
} from './new-account';
import { isSchoolAccountRole, type SchoolAccountRole } from './school-account.roles';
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

export interface SchoolAccountChanges {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  /** false closes the account, true reopens it. */
  isActive?: boolean;
}

type AccountRef = Pick<User, 'id' | 'tenantId' | 'role' | 'deletedAt'>;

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
    private readonly accountSessions: AccountSessionsService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly tenantContext: TenantContextService,
    private readonly appointments: LeaverAppointments,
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
    await this.assertEmailAvailable(tenantId, normalizeEmail(input.email));

    const { data, tempPassword } = await prepareAccount(
      tenantId,
      input,
      this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS),
    );
    const account = await this.insert(data);

    this.welcomeMail.schedule(tenantId, [account]);
    return { ...account, tempPassword };
  }

  async update(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
    changes: SchoolAccountChanges,
  ): Promise<SchoolAccount> {
    const account = await this.findOrThrow(tenantId, role, id);
    const details = {
      firstName: changes.firstName?.trim(),
      lastName: changes.lastName?.trim(),
      phone: changes.phone === undefined ? undefined : changes.phone?.trim() || null,
    };
    if (changes.isActive === false && !account.deletedAt) return this.close(account, details);

    const isReopening = changes.isActive === true && account.deletedAt !== null;
    const updated = await this.prisma.user.update({
      where: { id },
      data: { ...details, ...(isReopening && { deletedAt: null }) },
      select: ACCOUNT_SELECT,
    });
    if (isReopening) await this.trace(this.prisma, 'users.account_reopened', account);
    return updated;
  }

  async deactivate(tenantId: string, role: SchoolAccountRole, id: string): Promise<void> {
    await this.update(tenantId, role, id, { isActive: false });
  }

  /**
   * Every session ends with the account — an access token already handed out runs
   * out within minutes — and the phone stops receiving news about the children.
   * The links sent to choose a password end too: they would open the account
   * again to whoever kept them, once it is reopened. And nobody must come to
   * meet somebody who left.
   */
  private async close(
    account: AccountRef,
    details: Prisma.UserUpdateInput,
  ): Promise<SchoolAccount> {
    const { userId, role } = this.tenantContext.get()!;
    const actor: Actor = { id: userId, role, tenantId: account.tenantId };
    const { closed, cancelled } = await this.accountSessions.closeAllWith(
      account.id,
      async (tx, closedAt) => {
        await this.trace(tx, 'users.account_closed', account);
        await this.passwordLinks.endAll(tx, account.id, closedAt);
        const closed = await tx.user.update({
          where: { id: account.id },
          data: { ...details, deletedAt: closedAt },
          select: ACCOUNT_SELECT,
        });
        return { closed, cancelled: await this.appointments.cancelAll(tx, account, actor) };
      },
    );
    await this.appointments.tell(cancelled, actor);
    return closed;
  }

  /** Who gave or took away an access. The author is whoever makes the request. */
  private async trace(
    db: Prisma.TransactionClient,
    action: string,
    account: AccountRef,
  ): Promise<void> {
    await db.auditLog.create({
      data: {
        id: createId(),
        action,
        resource: 'user',
        tenantId: account.tenantId,
        userId: this.tenantContext.get()?.userId ?? null,
        metadata: { accountId: account.id, role: account.role },
      },
    });
  }

  private async findOrThrow(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
  ): Promise<AccountRef> {
    const account = await this.prisma.user.findFirst({
      where: { id, tenantId, role },
      select: { id: true, tenantId: true, role: true, deletedAt: true },
    });
    if (!account) {
      throw new NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: 'Compte introuvable.' });
    }
    return account;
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
  private async insert(data: PreparedAccount['data']): Promise<SchoolAccount> {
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
