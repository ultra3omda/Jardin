import { DEFAULT_TIME_ZONE, isReservedForKlasso } from '@ecole-saas/shared';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import {
  Prisma,
  TenantStatus,
  UserRole,
  type InviteToken,
  type Tenant,
  type User,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { InviteTokensService } from '../admin/invite-tokens.service';
import { NEVER_USED } from '../admin/school-direction';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { normalizeEmail } from '../users/accounts/new-account';
import { PasswordLinksService } from './core/password-links.service';
import type { RegisterAdminDto, RegisterDto, RegisterTenantDto } from './dto/register.dto';
import type { RequestMeta } from './utils/request-meta.utils';

const DEFAULT_BCRYPT_ROUNDS = 12;
const UNIQUE_VIOLATION = 'P2002';

/** The director who answers an invitation, ready to be stored. */
type NewDirector = Pick<
  Prisma.UserUncheckedCreateInput,
  'email' | 'passwordHash' | 'firstName' | 'lastName' | 'locale' | 'emailVerifiedAt' | 'lastLoginAt'
>;

export interface Registration {
  user: User;
  tenant: Tenant;
  /** Nobody has vouched for the address yet: a mail must confirm it. */
  isAddressUnverified: boolean;
}

/**
 * Turns an invitation into the account of a director: of the school it names, or of a
 * new one when it names none. The account, the school and the use of the invitation are
 * stored together.
 */
@Injectable()
export class InviteRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly inviteTokens: InviteTokensService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<Registration> {
    const email = normalizeEmail(dto.admin.email);
    const invite = await this.inviteTokens.validate(dto.inviteToken, email);
    assertIsForDirector(invite);
    // Whatever is typed about a school is ignored when the invitation names one.
    const newSchool = invite.tenantId ? null : await this.checkNewSchool(dto.tenant);

    const rounds = this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS);
    // An invitation sent to an address vouches for it. An open one does not.
    const isAddressUnverified = invite.invitedEmail === null;
    const now = new Date();
    const director: NewDirector = {
      ...describe(dto.admin),
      email,
      passwordHash: await bcrypt.hash(dto.admin.password, rounds),
      emailVerifiedAt: isAddressUnverified ? null : now,
      // Registering signs them in: from now on, the account is somebody's.
      lastLoginAt: now,
    };

    return this.prisma.$transaction(async (tx) => {
      const { user, tenant } = newSchool
        ? await this.createSchool(tx, invite, newSchool, director)
        : await this.joinSchool(tx, invite, director);
      await this.auditTrail.record(
        { action: 'auth.register', resource: 'auth', metadata: { inviteTokenId: invite.id } },
        { id: user.id, tenantId: tenant.id },
        meta,
        tx,
      );
      return { user, tenant, isAddressUnverified };
    });
  }

  private async checkNewSchool(
    school: RegisterTenantDto | undefined,
  ): Promise<Prisma.TenantCreateInput> {
    if (!school) {
      throw new BadRequestException({
        code: 'TENANT_DETAILS_REQUIRED',
        message: 'Cette invitation nécessite les informations de l’organisation.',
      });
    }
    const slug = school.slug.toLowerCase();
    if (isReservedForKlasso(slug)) {
      throw new BadRequestException({
        code: 'SLUG_RESERVED',
        message: `Le slug "${slug}" est réservé.`,
      });
    }
    if (await this.prisma.tenant.findUnique({ where: { slug } })) {
      throw new BadRequestException({
        code: 'TENANT_SLUG_TAKEN',
        message: `L’adresse « ${slug} » est déjà utilisée par un autre établissement.`,
      });
    }
    return {
      id: createId(),
      name: school.name.trim(),
      slug,
      type: school.type,
      locale: school.locale ?? 'fr',
      timezone: school.timezone ?? DEFAULT_TIME_ZONE,
      // A self-service org must complete the blocking onboarding wizard.
      // Set explicitly: the column default is ACTIVE (ADR 0016 §9).
      status: TenantStatus.PENDING_ONBOARDING,
    };
  }

  private async createSchool(
    tx: Prisma.TransactionClient,
    invite: InviteToken,
    school: Prisma.TenantCreateInput,
    director: NewDirector,
  ): Promise<{ user: User; tenant: Tenant }> {
    const userId = createId();
    await this.inviteTokens.consume(tx, invite.id, userId);
    const tenant = await tx.tenant.create({ data: school });
    const user = await tx.user.create({ data: asDirectorOf(tenant.id, userId, director) });
    return { user, tenant };
  }

  /** The school is there already, sometimes with the account prepared for its director. */
  private async joinSchool(
    tx: Prisma.TransactionClient,
    invite: InviteToken,
    director: NewDirector,
  ): Promise<{ user: User; tenant: Tenant }> {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: invite.tenantId! } });
    const holder = await tx.user.findFirst({
      where: { tenantId: tenant.id, email: director.email },
      select: { id: true },
    });
    const userId = holder?.id ?? createId();
    await this.inviteTokens.consume(tx, invite.id, userId);
    const user = holder
      ? await this.takeOver(tx, invite, userId, director)
      : await this.open(tx, asDirectorOf(tenant.id, userId, director));
    return { user, tenant };
  }

  /**
   * Gives the invited person the account prepared for them. Only one that nobody has
   * ever confirmed nor used: any other belongs to somebody, whose password stays theirs.
   */
  private async takeOver(
    tx: Prisma.TransactionClient,
    invite: InviteToken,
    accountId: string,
    director: NewDirector,
  ): Promise<User> {
    // Without an address on the invitation, nothing says that it was meant for them.
    if (!invite.invitedEmail) throw alreadyHasAccount();
    const { count } = await tx.user.updateMany({
      where: {
        id: accountId,
        tenantId: invite.tenantId,
        email: invite.invitedEmail,
        role: UserRole.SCHOOL_ADMIN,
        ...NEVER_USED,
      },
      data: director,
    });
    if (count === 0) throw alreadyHasAccount();
    const now = new Date();
    await this.passwordLinks.endAll(tx, accountId, now);
    // Accounts once registered without a trace of it may still have an open session.
    await tx.refreshToken.updateMany({
      where: { userId: accountId, revokedAt: null },
      data: { revokedAt: now },
    });
    return tx.user.findUniqueOrThrow({ where: { id: accountId } });
  }

  /**
   * Two links to the same address can be answered at the same moment: the unique key
   * settles it. No query may follow a violation, which has aborted the transaction.
   */
  private async open(
    tx: Prisma.TransactionClient,
    data: Prisma.UserUncheckedCreateInput,
  ): Promise<User> {
    try {
      return await tx.user.create({ data });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === UNIQUE_VIOLATION) {
        throw alreadyHasAccount();
      }
      throw err;
    }
  }
}

function describe({ firstName, lastName, locale }: RegisterAdminDto) {
  return { firstName: firstName.trim(), lastName: lastName.trim(), ...(locale && { locale }) };
}

function asDirectorOf(
  tenantId: string,
  id: string,
  director: NewDirector,
): Prisma.UserUncheckedCreateInput {
  return { ...director, id, tenantId, role: UserRole.SCHOOL_ADMIN };
}

/**
 * Teachers, staff and parents have their account opened by their school, the platform's
 * own people by the platform: none of them registers with an invitation.
 */
function assertIsForDirector({ intendedRole }: InviteToken): void {
  if (intendedRole === UserRole.SCHOOL_ADMIN) return;
  throw new BadRequestException({
    code: 'INVITE_ROLE_NOT_SUPPORTED_FOR_REGISTER',
    message:
      'Cette invitation ne permet pas de créer un compte ici : demandez à votre établissement de vous ouvrir un accès.',
  });
}

function alreadyHasAccount(): ConflictException {
  return new ConflictException({
    code: 'INVITEE_ALREADY_HAS_ACCOUNT',
    message:
      'Cette adresse a déjà un compte dans cet établissement. Connectez-vous, ou passez par « Mot de passe oublié ». Si ce compte a été fermé, demandez une invitation à une autre adresse.',
  });
}
