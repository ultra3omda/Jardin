import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, UserRole, type Tenant, type User } from '@prisma/client';

import { PasswordLinksService } from '../auth/core/password-links.service';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { normalizeEmail } from '../users/accounts/new-account';
import type { SentInviteDto } from './dto/director-invitation.dto';
import {
  alreadyDirected,
  directorAddressUnknown,
  hasJoined,
  NEVER_USED,
  tenantNotFound,
} from './school-direction';
import { SchoolInvitationsService, type InviteIssuer } from './school-invitations.service';

const UNIQUE_VIOLATION = 'P2002';

/** What the platform does about the direction of a school that exists. */
@Injectable()
export class SchoolDirectorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: SchoolInvitationsService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /**
   * Invites the director of a school nobody has joined yet once more, at another address
   * if the first one was wrong. The previous links stop working.
   */
  async resendInvite(
    tenantId: string,
    issuer: InviteIssuer,
    email?: string,
  ): Promise<SentInviteDto> {
    const school = await this.findOrThrow(tenantId);
    const directors = await this.prisma.user.findMany({
      where: { tenantId: school.id, role: UserRole.SCHOOL_ADMIN, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    if (directors.some(hasJoined)) throw alreadyDirected();

    const [prepared] = directors;
    const states = await this.invitations.statesOf([
      { id: school.id, directorEmail: prepared?.email },
    ]);
    const known = prepared?.email ?? states.get(school.id)?.email;
    const address = email ? normalizeEmail(email) : known;
    if (!address) throw directorAddressUnknown();
    await this.assertNoAccount(school.id, address);
    const waiting = [
      { tenantId: school.id },
      ...(prepared ? [{ tenantId: null, invitedEmail: prepared.email }] : []),
    ];
    return this.invitations.renew(school, address, issuer, { OR: waiting }, async (tx) => {
      if (prepared && prepared.email !== address) {
        await this.correctAddress(tx, prepared, address, issuer);
      }
    });
  }

  /** Invites one more person to direct a school. It creates nothing but the invitation. */
  async inviteDirector(
    tenantId: string,
    issuer: InviteIssuer,
    email: string,
  ): Promise<SentInviteDto> {
    const school = await this.findOrThrow(tenantId);
    const address = normalizeEmail(email);
    await this.assertNoAccount(school.id, address);
    return this.invitations.renew(school, address, issuer, {
      tenantId: school.id,
      invitedEmail: address,
    });
  }

  /**
   * An address belongs to one account of a school, open or closed: nobody could answer
   * the invitation, except with the account that was prepared for them.
   */
  private async assertNoAccount(tenantId: string, email: string): Promise<void> {
    const holder = await this.prisma.user.findFirst({ where: { tenantId, email } });
    if (holder && !isPreparedForDirector(holder)) throw addressHasAccount();
  }

  /** The account waits for whoever is invited, so it follows the invitation. */
  private async correctAddress(
    tx: Prisma.TransactionClient,
    prepared: User,
    email: string,
    { id, meta }: InviteIssuer,
  ): Promise<void> {
    try {
      await tx.user.updateMany({ where: { id: prepared.id, ...NEVER_USED }, data: { email } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === UNIQUE_VIOLATION) {
        throw addressHasAccount();
      }
      throw err;
    }
    // Whoever reads the wrong mailbox may have asked for a password in the meantime.
    await this.passwordLinks.endAll(tx, prepared.id, new Date());
    await this.auditTrail.record(
      {
        action: 'admin.tenant.director_email_corrected',
        resource: 'tenant',
        metadata: {
          tenantId: prepared.tenantId,
          userId: prepared.id,
          changes: describeChanges({ email: prepared.email }, { email }, { show: ['email'] }),
        },
      },
      { id, tenantId: null },
      meta,
      tx,
    );
  }

  private async findOrThrow(id: string): Promise<Tenant> {
    const school = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!school) throw tenantNotFound();
    return school;
  }
}

function isPreparedForDirector(user: User): boolean {
  return user.role === UserRole.SCHOOL_ADMIN && !user.deletedAt && !hasJoined(user);
}

function addressHasAccount(): ConflictException {
  return new ConflictException({
    code: 'INVITED_ADDRESS_HAS_ACCOUNT',
    message: 'Cette adresse a déjà un compte dans cet établissement. Invitez-en une autre.',
  });
}
