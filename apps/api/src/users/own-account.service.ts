import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContractStatus, UserRole, type Prisma, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { LeaverAppointments } from '../appointments/leaver-appointments.service';
import { AccountSessionsService } from '../auth/core/account-sessions.service';
import { AuthTrailService } from '../auth/core/auth-trail.service';
import { PasswordLinksService } from '../auth/core/password-links.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { SUPPORT_EMAIL } from '../common/contact';
import { PrismaService } from '../common/prisma/prisma.service';
import { employeeFields } from '../hr/employee';
import { HrNotices } from '../hr/hr-notices.service';
import type { ChangePasswordDto } from './dto/change-password.dto';

const RESOURCE = 'user';
const STAFF_ROLES: readonly UserRole[] = [UserRole.TEACHER, UserRole.STAFF];

/** Those without whom nobody is left to run a school, or the platform. */
const REFUSAL_FOR_THE_LAST: Partial<Record<UserRole, { code: string; message: string }>> = {
  [UserRole.SCHOOL_ADMIN]: {
    code: 'LAST_ADMIN',
    message: `Vous êtes la seule personne à administrer votre établissement. Écrivez à ${SUPPORT_EMAIL} pour en nommer une autre avant de supprimer votre compte.`,
  },
  [UserRole.SUPER_ADMIN]: {
    code: 'LAST_SUPER_ADMIN',
    message: 'Ce compte est le dernier à administrer la plateforme : il ne peut pas être supprimé.',
  },
};

/**
 * What people decide about their own access: a new password, or no account any
 * more. Both ask for the current password again, since an open session may be
 * that of somebody who left their computer unlocked.
 */
@Injectable()
export class OwnAccountService {
  private readonly logger = new Logger(OwnAccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly accountSessions: AccountSessionsService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly auditTrail: AuditTrailService,
    private readonly authTrail: AuthTrailService,
    private readonly appointments: LeaverAppointments,
    private readonly staffNotices: HrNotices,
  ) {}

  /**
   * Sets a new password. Every session ends, the current one included, and so
   * do the reset links that were sent before.
   */
  async changePassword(userId: string, dto: ChangePasswordDto, meta: RequestMeta): Promise<void> {
    const user = await this.confirm(userId, dto.currentPassword, meta);
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException({
        code: 'NEW_PASSWORD_SAME_AS_CURRENT',
        message: "Le nouveau mot de passe doit être différent de l'actuel.",
      });
    }

    const rounds = this.config.get<number>('bcryptRounds', 12);
    const passwordHash = await bcrypt.hash(dto.newPassword, rounds);

    await this.accountSessions.closeAllWith(userId, async (tx, closedAt) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, passwordChangedAt: closedAt },
      });
      await this.passwordLinks.endAll(tx, userId, closedAt);
      await this.auditTrail.record(
        { action: 'users.password_changed', resource: RESOURCE },
        user,
        meta,
        tx,
      );
    });
    this.logger.log(`Password changed for userId=${userId} — all sessions revoked`);
  }

  /**
   * Closes the account and every session, and cancels the appointments to come.
   * The row is kept, for the audit log and for what the person signed. The staff file of an
   * employee stays as it is: no longer using Klasso is not leaving the school.
   */
  async close(userId: string, currentPassword: string, meta: RequestMeta): Promise<void> {
    const user = await this.confirm(userId, currentPassword, meta);

    const cancelled = await this.accountSessions.closeAllWith(userId, async (tx, closedAt) => {
      await this.keepSomebodyInCharge(tx, user);
      await tx.user.update({ where: { id: userId }, data: { deletedAt: closedAt } });
      await this.passwordLinks.endAll(tx, userId, closedAt);
      await this.auditTrail.record(
        { action: 'users.soft_deleted', resource: RESOURCE },
        user,
        meta,
        tx,
      );
      return this.appointments.cancelAll(tx, user, user);
    });
    await this.appointments.tell(cancelled, user);
    await this.tellDirection(user);
    this.logger.log(`User soft-deleted: userId=${userId}`);
  }

  /** The direction keeps the contract: it learns that an employee can no longer be reached here. */
  private async tellDirection(user: User): Promise<void> {
    const { id, tenantId, role } = user;
    if (!tenantId || !STAFF_ROLES.includes(role)) return;
    const running = await this.prisma.employmentContract.count({
      where: { tenantId, userId: id, status: ContractStatus.ACTIVE, deletedAt: null },
    });
    this.staffNotices.tellDirection(tenantId, user, {
      subject: 'staff-account-closed',
      employee: employeeFields(user).employeeName,
      employeeId: id,
      hasRunningContract: running > 0,
    });
  }

  /** The account, once the person has proved to know its password. */
  private async confirm(userId: string, password: string, meta: RequestMeta): Promise<User> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new NotFoundException('User not found');
    if (await bcrypt.compare(password, user.passwordHash)) return user;

    // Not waited for: the trace takes a connection of its own while the request
    // still holds one. Many refusals at once would wait for each other.
    void this.authTrail.record('users.password_refused', {
      userId,
      tenantId: user.tenantId,
      ...meta,
    });
    throw new UnauthorizedException({
      code: 'CURRENT_PASSWORD_INVALID',
      message: 'Le mot de passe actuel est incorrect.',
    });
  }

  /**
   * Refuses the departure of the last person in charge. Those who leave at the
   * same moment wait for each other: the second must see that the first left.
   * Whoever never confirmed their address cannot sign in, so they do not count.
   */
  private async keepSomebodyInCharge(
    tx: Prisma.TransactionClient,
    { id, role, tenantId }: User,
  ): Promise<void> {
    const refusal = REFUSAL_FOR_THE_LAST[role];
    if (!refusal) return;

    const everyone = `in charge: ${tenantId ?? 'platform'}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${everyone}, 0))`;
    const others = await tx.user.count({
      where: { role, tenantId, deletedAt: null, emailVerifiedAt: { not: null }, id: { not: id } },
    });
    if (others === 0) throw new ConflictException(refusal);
  }
}
