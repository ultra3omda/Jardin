import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, UserRole, type User } from '@prisma/client';

import type { Actor } from '../../appointments/appointment-changes.service';
import type { AppointmentRow } from '../../appointments/appointment-views.service';
import { LeaverAppointments } from '../../appointments/leaver-appointments.service';
import { AccountSessionsService } from '../../auth/core/account-sessions.service';
import { PasswordLinksService } from '../../auth/core/password-links.service';
import { EmailVerificationService } from '../../auth/email-verification.service';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { sameText } from '../../common/prisma/same-text';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { closeStaffFile } from '../../hr/departure';
import { type LinkAuthor, ParentLinksService } from '../../parent-relations/parent-links.service';
import { assertEmailAvailable, refusingATakenAddress } from './address-conflict';
import {
  findSchoolOfAccount,
  normalizeEmail,
  prepareAccount,
  type NewSchoolAccount,
} from './new-account';
import type { SchoolAccountRole } from './school-account.roles';
import { WelcomeMailService } from './welcome-mail.service';

const DEFAULT_BCRYPT_ROUNDS = 12;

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
  /** What the person signs in with from now on. */
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  /** false closes the account, true reopens it. */
  isActive?: boolean;
}

type Tx = Prisma.TransactionClient;
type StoredAccount = SchoolAccount & Pick<User, 'lastLoginAt'>;

/** Who changes an account: the agenda asks for their role too. */
export interface AccountAuthor extends LinkAuthor {
  actor: Actor;
}

/** What a change leaves: the account, and the appointments it put an end to. */
interface Saved {
  account: SchoolAccount;
  cancelled: AppointmentRow[];
}

/** What a change comes down to, for an account in a given state. */
interface Outcome {
  details: Pick<Prisma.UserUpdateInput, 'email' | 'firstName' | 'lastName' | 'phone'>;
  isClosing: boolean;
  isReopening: boolean;
  /** Signs in with another address. */
  isMoving: boolean;
}

/** `tempPassword` leaves the server here and nowhere else. */
export type CreatedSchoolAccount = SchoolAccount & { tempPassword: string };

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
    private readonly emailVerification: EmailVerificationService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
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

  /**
   * Opens an account the person can use at once, and tells them by e-mail. A parent finds the
   * children whose file names their address: it is often written before the account is opened.
   */
  async create(
    tenantId: string,
    input: NewSchoolAccount,
    author: LinkAuthor,
  ): Promise<CreatedSchoolAccount> {
    await assertEmailAvailable(this.prisma, tenantId, normalizeEmail(input.email));

    const { data, tempPassword } = await prepareAccount(
      await findSchoolOfAccount(this.prisma, tenantId),
      input,
      this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS),
    );
    const opening = this.prisma.$transaction(async (tx) => {
      const account = await tx.user.create({ data, select: ACCOUNT_SELECT });
      await this.trace(tx, 'users.account_opened', account, author);
      await this.linkChildren(tx, tenantId, account, author);
      return account;
    });
    const account = await refusingATakenAddress(opening);

    this.welcomeMail.schedule(tenantId, [account]);
    return { ...account, tempPassword };
  }

  /**
   * Whoever signed in with a former address, or was sent a link there, must not get in any more:
   * every session ends when the address changes, as it does when the account closes.
   */
  async update(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
    changes: SchoolAccountChanges,
    author: AccountAuthor,
  ): Promise<SchoolAccount> {
    const account = await this.findOrThrow(tenantId, role, id);
    const outcome = outcomeOf(account, changes);
    if (outcome.isMoving) {
      await assertEmailAvailable(this.prisma, tenantId, String(outcome.details.email));
    }
    const save = (tx: Tx, at: Date) => this.save(tx, tenantId, account, outcome, author, at);
    const endsAccess = outcome.isClosing || outcome.isMoving;
    const { account: saved, cancelled } = await refusingATakenAddress(
      endsAccess
        ? this.accountSessions.closeAllWith(id, save)
        : this.prisma.$transaction((tx) => save(tx, new Date())),
    );
    await this.appointments.tell(cancelled, author.actor);
    if (outcome.isMoving && !saved.deletedAt) this.sendWayIn(tenantId, account, saved, author);
    return saved;
  }

  async deactivate(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
    author: AccountAuthor,
  ): Promise<void> {
    await this.update(tenantId, role, id, { isActive: false }, author);
  }

  private async save(
    tx: Tx,
    tenantId: string,
    before: StoredAccount,
    { details, isClosing, isReopening, isMoving }: Outcome,
    author: AccountAuthor,
    at: Date,
  ): Promise<Saved> {
    const cancelled = isClosing ? await this.close(tx, tenantId, before, author) : [];
    if (isReopening) await this.trace(tx, 'users.account_reopened', before, author);
    if (isClosing || isMoving) await this.endLinks(tx, before.id, at);

    const saved = await tx.user.update({
      where: { id: before.id, tenantId },
      data: {
        ...details,
        ...(isMoving && { emailVerifiedAt: null }),
        ...(isClosing && { deletedAt: at }),
        ...(isReopening && { deletedAt: null }),
      },
      select: ACCOUNT_SELECT,
    });
    if (isMoving) await this.followOnFiles(tx, tenantId, before, saved.email);
    if (isMoving || isReopening) await this.linkChildren(tx, tenantId, saved, author);

    const changes = describeChanges<SchoolAccount>(before, saved, {
      show: ['email', 'firstName', 'lastName'],
      hide: ['phone'],
    });
    if (changes.fields.length > 0) {
      await this.trace(tx, 'users.account_updated', before, author, changes);
    }
    return { account: saved, cancelled };
  }

  /**
   * An access token already handed out runs out within minutes. An employee's file closes too, and
   * nobody must come to meet somebody who left.
   */
  private async close(
    tx: Tx,
    tenantId: string,
    account: StoredAccount,
    author: AccountAuthor,
  ): Promise<AppointmentRow[]> {
    await this.trace(tx, 'users.account_closed', account, author);
    const leaver = { id: account.id, tenantId };
    if (account.role !== UserRole.PARENT) {
      await closeStaffFile(tx, leaver, (event) =>
        this.audit.record(event, author.actor, author.meta, tx),
      );
    }
    return this.appointments.cancelAll(tx, leaver, author.actor);
  }

  /** The links already sent would open the account to whoever kept them. */
  private async endLinks(tx: Tx, userId: string, at: Date): Promise<void> {
    await this.passwordLinks.endAll(tx, userId, at);
    await tx.emailVerificationToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: at },
    });
  }

  /**
   * The files of their children that name the former address: left there, it would link the
   * children to whoever is given an account with it one day.
   */
  private async followOnFiles(
    tx: Tx,
    tenantId: string,
    { id, role, email }: StoredAccount,
    newEmail: string,
  ): Promise<void> {
    if (role !== UserRole.PARENT) return;
    await tx.student.updateMany({
      where: {
        tenantId,
        parentEmail: sameText(email),
        parentRelations: { some: { parentUserId: id } },
      },
      data: { parentEmail: newEmail },
    });
  }

  private async linkChildren(
    tx: Tx,
    tenantId: string,
    { id, email, role, deletedAt }: SchoolAccount,
    author: LinkAuthor,
  ): Promise<void> {
    if (role !== UserRole.PARENT || deletedAt) return;
    await this.parentLinks.openForAddress(tx, { id, email, tenantId }, author);
  }

  /** Somebody who never came in needs a password; the others only confirm their new address. */
  private sendWayIn(
    tenantId: string,
    { lastLoginAt }: StoredAccount,
    saved: SchoolAccount,
    { meta }: LinkAuthor,
  ): void {
    if (lastLoginAt) {
      this.tenantContext.runDetached(() => this.emailVerification.mintAndSend(saved, meta));
    } else {
      this.welcomeMail.schedule(tenantId, [saved]);
    }
  }

  private trace(
    tx: Tx,
    action: string,
    { id, role }: Pick<User, 'id' | 'role'>,
    { actor, meta }: LinkAuthor,
    details: Prisma.InputJsonObject = {},
  ): Promise<void> {
    const metadata = { accountId: id, role, ...details };
    return this.audit.record({ action, resource: 'user', metadata }, actor, meta, tx);
  }

  private async findOrThrow(
    tenantId: string,
    role: SchoolAccountRole,
    id: string,
  ): Promise<StoredAccount> {
    const account = await this.prisma.user.findFirst({
      where: { id, tenantId, role },
      select: { ...ACCOUNT_SELECT, lastLoginAt: true },
    });
    if (!account) {
      throw new NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: 'Compte introuvable.' });
    }
    return account;
  }
}

function outcomeOf(account: StoredAccount, changes: SchoolAccountChanges): Outcome {
  const email = changes.email === undefined ? undefined : normalizeEmail(changes.email);
  return {
    details: {
      email,
      firstName: changes.firstName?.trim(),
      lastName: changes.lastName?.trim(),
      phone: changes.phone === undefined ? undefined : changes.phone?.trim() || null,
    },
    isClosing: changes.isActive === false && account.deletedAt === null,
    isReopening: changes.isActive === true && account.deletedAt !== null,
    isMoving: email !== undefined && email !== account.email,
  };
}
