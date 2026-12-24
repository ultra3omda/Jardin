import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { UserRole, type InviteToken, type Prisma } from '@prisma/client';

import { generateRefreshToken, hashRefreshToken } from '../auth/utils/token.utils';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateInviteTokenDto } from './dto/create-invite-token.dto';
import {
  InviteLookupDto,
  InviteTokenCreatedDto,
  InviteTokenListItemDto,
  InviteTokenStatus,
} from './dto/invite-token-response.dto';

const DEFAULT_EXPIRES_IN_DAYS = 7;
const MS_PER_DAY = 86_400_000;

/** Why a link opens nothing, in the words of whoever clicked on it. */
const REFUSALS = {
  INVITE_TOKEN_UNKNOWN: "Ce lien d'invitation n'est pas reconnu. Demandez-en un nouveau.",
  INVITE_TOKEN_CONSUMED:
    "Ce lien d'invitation a déjà été utilisé. Connectez-vous avec le compte créé.",
  INVITE_TOKEN_EXPIRED: "Ce lien d'invitation a expiré. Demandez-en un nouveau.",
} as const;

const WITH_SCHOOL = {
  tenant: { select: { name: true, deletedAt: true } },
} satisfies Prisma.InviteTokenInclude;

type FoundInvite = Prisma.InviteTokenGetPayload<{ include: typeof WITH_SCHOOL }>;

export interface InviteOptions {
  /**
   * The school the link opens: whoever registers with it becomes a director of this
   * school, instead of creating one. Checked by the caller, never taken from a request
   * as it is.
   */
  tenantId?: string | null;
  /** The site the link leads to, when it is the school's own address. */
  baseUrl?: string;
  /** The caller's transaction, so that the link exists only with what it opens. */
  db?: Prisma.TransactionClient;
}

@Injectable()
export class InviteTokensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /**
   * Mint a new invite token. Returns the plaintext ONCE — only its SHA-256
   * hash is persisted. The caller is responsible for transmitting the URL
   * to the invitee.
   */
  async create(
    issuerId: string,
    dto: CreateInviteTokenDto,
    meta: RequestMeta = {},
    { tenantId = null, baseUrl, db }: InviteOptions = {},
  ): Promise<InviteTokenCreatedDto> {
    const plaintext = generateRefreshToken();
    const expiresInDays = dto.expiresInDays ?? DEFAULT_EXPIRES_IN_DAYS;
    const invite = {
      id: createId(),
      invitedEmail: dto.invitedEmail?.trim().toLowerCase() ?? null,
      intendedRole: dto.intendedRole ?? UserRole.SCHOOL_ADMIN,
      tenantId,
      expiresAt: new Date(Date.now() + expiresInDays * MS_PER_DAY),
    };

    const write = async (tx: Prisma.TransactionClient): Promise<void> => {
      await tx.inviteToken.create({
        data: { ...invite, tokenHash: hashRefreshToken(plaintext), createdById: issuerId },
      });
      const { id: inviteTokenId, ...details } = invite;
      await this.trace(tx, 'admin.invite_token.mint', issuerId, meta, {
        inviteTokenId,
        ...details,
      });
    };
    await (db ? write(db) : this.prisma.$transaction(write));

    const site = baseUrl ?? this.config.get<string>('webAppUrl', 'https://klasso.tn');
    return {
      id: invite.id,
      token: plaintext,
      url: `${site}/register?token=${plaintext}`,
      invitedEmail: invite.invitedEmail,
      intendedRole: invite.intendedRole,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  /**
   * List invite tokens with their derived status. Optional `status` filter.
   * Newest first by createdAt. Note: plaintext token is NEVER returned here.
   */
  async list(status?: InviteTokenStatus): Promise<InviteTokenListItemDto[]> {
    const rows = await this.prisma.inviteToken.findMany({
      orderBy: { createdAt: 'desc' },
      include: WITH_SCHOOL,
    });
    const now = Date.now();
    const items = rows.map((row) => this.toListItem(row, now));
    return status ? items.filter((i) => i.status === status) : items;
  }

  /**
   * Revoke an invite token by forcing its expiration to "now". The row is
   * preserved for audit. A revoked token shows up as `expired` in `list()`.
   */
  async revoke(id: string, superAdminId: string, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.prisma.inviteToken.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'INVITE_TOKEN_NOT_FOUND',
        message: "Cette invitation n'existe pas.",
      });
    }
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.inviteToken.updateMany({
        where: { id, consumedAt: null },
        data: { expiresAt: new Date() },
      });
      if (count === 0) {
        throw new BadRequestException({
          code: 'INVITE_TOKEN_ALREADY_CONSUMED',
          message: 'Cette invitation a déjà été utilisée : elle ne peut plus être révoquée.',
        });
      }
      await this.trace(tx, 'admin.invite_token.revoke', superAdminId, meta, {
        inviteTokenId: id,
        tenantId: existing.tenantId,
      });
    });
  }

  /** Ends the links to a school that nobody has used yet, in favour of another one. */
  async cancel(
    tx: Prisma.TransactionClient,
    tenantId: string,
    which: Prisma.InviteTokenWhereInput,
    issuer: { id: string; meta?: RequestMeta },
  ): Promise<void> {
    const now = new Date();
    const { count } = await tx.inviteToken.updateMany({
      where: {
        AND: [which, { intendedRole: UserRole.SCHOOL_ADMIN, consumedAt: null }],
        expiresAt: { gt: now },
      },
      data: { expiresAt: now },
    });
    if (count === 0) return;
    await this.trace(tx, 'admin.invite_token.replace', issuer.id, issuer.meta ?? {}, {
      tenantId,
      count,
    });
  }

  /**
   * What a link opens, for the page it leads to. One answer for every link that opens
   * nothing: whoever tries some learns nothing about them.
   */
  async lookup(plaintext: string): Promise<InviteLookupDto> {
    const invite = await this.find(plaintext);
    if (!invite || refusalOf(invite)) {
      throw new NotFoundException({
        code: 'INVITE_NOT_USABLE',
        message:
          "Ce lien d'invitation n'est plus valable. S'il a déjà servi, connectez-vous ; sinon, demandez-en un nouveau.",
      });
    }
    return {
      bound: invite.tenant !== null,
      organizationName: invite.tenant?.name ?? null,
      invitedEmail: invite.invitedEmail,
      intendedRole: invite.intendedRole,
    };
  }

  /**
   * The invitation somebody answers, or the reason why it is refused. Read-only: the
   * link is used up by {@link consume}, together with what it opens.
   */
  async validate(plaintext: string, consumingEmail: string): Promise<InviteToken> {
    const invite = await this.find(plaintext);
    if (!invite) throw refused('INVITE_TOKEN_UNKNOWN');
    const refusal = refusalOf(invite);
    if (refusal) throw refused(refusal);
    if (invite.invitedEmail && invite.invitedEmail !== consumingEmail.trim().toLowerCase()) {
      throw new BadRequestException({
        code: 'INVITE_EMAIL_MISMATCH',
        message:
          "Cette invitation est réservée à une autre adresse e-mail. Utilisez l'adresse qui l'a reçue.",
      });
    }
    return invite;
  }

  /**
   * Uses a link up, in the transaction of what it opens. Of two answers sent at the same
   * moment, only one gets through.
   */
  async consume(tx: Prisma.TransactionClient, id: string, userId: string): Promise<void> {
    const now = new Date();
    const { count } = await tx.inviteToken.updateMany({
      where: { id, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now, consumedByUserId: userId },
    });
    if (count === 0) throw refused('INVITE_TOKEN_CONSUMED');
  }

  // ===== Private =====

  private find(plaintext: string): Promise<FoundInvite | null> {
    return this.prisma.inviteToken.findUnique({
      where: { tokenHash: hashRefreshToken(plaintext) },
      include: WITH_SCHOOL,
    });
  }

  private toListItem(row: FoundInvite, nowMs: number): InviteTokenListItemDto {
    let status: InviteTokenStatus;
    if (row.consumedAt) {
      status = 'consumed';
    } else if (row.expiresAt.getTime() < nowMs) {
      status = 'expired';
    } else {
      status = 'pending';
    }
    return {
      id: row.id,
      invitedEmail: row.invitedEmail,
      intendedRole: row.intendedRole,
      expiresAt: row.expiresAt.toISOString(),
      consumedAt: row.consumedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      status,
      tenantId: row.tenantId,
      organizationName: row.tenant?.name ?? null,
    };
  }

  /** The platform acts for no school in particular: the one concerned is in the details. */
  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    userId: string,
    meta: RequestMeta,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.auditTrail.record(
      { action, resource: 'invite_token', metadata },
      { id: userId, tenantId: null },
      meta,
      tx,
    );
  }
}

function refusalOf(invite: FoundInvite): keyof typeof REFUSALS | null {
  if (invite.consumedAt) return 'INVITE_TOKEN_CONSUMED';
  const isOver = invite.expiresAt.getTime() <= Date.now();
  // A school removed since takes its invitations with it.
  return isOver || invite.tenant?.deletedAt ? 'INVITE_TOKEN_EXPIRED' : null;
}

function refused(code: keyof typeof REFUSALS): BadRequestException {
  return new BadRequestException({ code, message: REFUSALS[code] });
}
