import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { Locale, UserRole, type Prisma, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { AccountSessionsService } from '../auth/core/account-sessions.service';
import { PasswordLinksService } from '../auth/core/password-links.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { normalizeEmail } from '../users/accounts/new-account';
import type { CommercialAgentDto } from './dto/commercial-response.dto';
import type { CreateCommercialAgentDto } from './dto/create-commercial-agent.dto';

const DEFAULT_BCRYPT_ROUNDS = 12;

/** The platform person who gives or takes an access away. */
interface Issuer {
  id: string;
  meta: RequestMeta;
}

/** The accounts of the sales agents. They belong to the platform, not to a school. */
@Injectable()
export class CommercialAgentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly accountSessions: AccountSessionsService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  async create(dto: CreateCommercialAgentDto, issuer: Issuer): Promise<CommercialAgentDto> {
    const email = normalizeEmail(dto.email);
    await this.assertEmailAvailable(email);
    const rounds = this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS);
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const agent = await this.prisma.$transaction(async (tx) => {
      const account = await tx.user.create({
        data: {
          id: createId(),
          tenantId: null,
          email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          role: UserRole.COMMERCIAL,
          locale: dto.locale ?? Locale.fr,
          emailVerifiedAt: new Date(), // vetted by the super-admin → no email round-trip
        },
      });
      await this.trace(tx, 'commercial.agent.created', account, issuer);
      return account;
    });
    return toAgent(agent);
  }

  async list({ includeInactive = false } = {}): Promise<CommercialAgentDto[]> {
    const agents = await this.prisma.user.findMany({
      where: { role: UserRole.COMMERCIAL, ...(includeInactive ? {} : { deletedAt: null }) },
      orderBy: { createdAt: 'desc' },
    });
    return agents.map(toAgent);
  }

  /**
   * Keeps an agent out, or lets them in again. The account stays: it says who signed the
   * schools, whose invitations go on working.
   */
  async setActive(id: string, isActive: boolean, issuer: Issuer): Promise<CommercialAgentDto> {
    const agent = await this.prisma.user.findFirst({
      where: { id, role: UserRole.COMMERCIAL, tenantId: null },
    });
    if (!agent) {
      throw new NotFoundException({ code: 'ACCOUNT_NOT_FOUND', message: 'Compte introuvable.' });
    }
    if (isActive === !agent.deletedAt) return toAgent(agent);
    return toAgent(await (isActive ? this.reopen(agent, issuer) : this.close(agent, issuer)));
  }

  /** The links to choose a password end too: they would work again once it is reopened. */
  private close(agent: User, issuer: Issuer): Promise<User> {
    return this.accountSessions.closeAllWith(agent.id, async (tx, closedAt) => {
      await this.passwordLinks.endAll(tx, agent.id, closedAt);
      await this.trace(tx, 'commercial.agent.deactivated', agent, issuer);
      return tx.user.update({ where: { id: agent.id }, data: { deletedAt: closedAt } });
    });
  }

  private reopen(agent: User, issuer: Issuer): Promise<User> {
    return this.prisma.$transaction(async (tx) => {
      await this.trace(tx, 'commercial.agent.reactivated', agent, issuer);
      return tx.user.update({ where: { id: agent.id }, data: { deletedAt: null } });
    });
  }

  /** An address belongs to one platform account at most, whatever its state. */
  private async assertEmailAvailable(email: string): Promise<void> {
    const holder = await this.prisma.user.findFirst({ where: { tenantId: null, email } });
    if (!holder) return;
    if (holder.deletedAt && holder.role === UserRole.COMMERCIAL) {
      throw new ConflictException({
        code: 'ACCOUNT_DEACTIVATED',
        message:
          "Cette adresse est celle d'un commercial désactivé. Réactivez-le au lieu d'en créer un autre.",
        accountId: holder.id,
      });
    }
    throw new ConflictException({
      code: 'EMAIL_TAKEN',
      message: 'Cette adresse e-mail est déjà utilisée.',
    });
  }

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    { id, email }: Pick<User, 'id' | 'email'>,
    issuer: Issuer,
  ): Promise<void> {
    return this.auditTrail.record(
      { action, resource: 'commercial', metadata: { commercialId: id, email } },
      { id: issuer.id, tenantId: null },
      issuer.meta,
      tx,
    );
  }
}

function toAgent(account: User): CommercialAgentDto {
  return {
    id: account.id,
    email: account.email,
    firstName: account.firstName,
    lastName: account.lastName,
    isActive: account.deletedAt === null,
    createdAt: account.createdAt.toISOString(),
    lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
  };
}
