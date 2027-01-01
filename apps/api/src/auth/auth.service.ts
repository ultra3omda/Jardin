import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Tenant, User } from '@prisma/client';

import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { isSchoolAccountRole } from '../users/accounts/school-account.roles';
import { AccountSessionsService, type OpenedSession } from './core/account-sessions.service';
import { AuthTrailService } from './core/auth-trail.service';
import {
  RefusalReason,
  SessionRenewalService,
  type RefusedSession,
} from './core/session-renewal.service';
import { AuthResponseDto, MeResponseDto, TenantDto, UserDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { EmailVerificationService } from './email-verification.service';
import { InviteRegistrationService } from './invite-registration.service';
import { CredentialsService } from './login/credentials.service';
import type { JwtPayload } from './strategies/jwt.strategy';
import type { RequestMeta } from './utils/request-meta.utils';
import { hashRefreshToken } from './utils/token.utils';

/** Refusals worth a trace. An unknown or expired token names nobody's trouble. */
const REFUSED_REFRESH_AUDIT: Partial<Record<RefusalReason, string>> = {
  [RefusalReason.AccountClosed]: 'auth.refresh.account_closed',
  [RefusalReason.SessionClosed]: 'auth.refresh.revoked_token',
  [RefusalReason.Stolen]: 'auth.token_reuse_detected',
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly inviteRegistration: InviteRegistrationService,
    private readonly emailVerification: EmailVerificationService,
    private readonly credentials: CredentialsService,
    private readonly accountSessions: AccountSessionsService,
    private readonly sessionRenewal: SessionRenewalService,
    private readonly trail: AuthTrailService,
  ) {}

  // ===== Public API =====

  /** Opens the account an invitation gives right to, and signs its owner in. */
  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const { user, tenant, isAddressUnverified } = await this.inviteRegistration.register(dto, meta);
    // Best-effort: failure is logged inside the service and does NOT block registration.
    if (isAddressUnverified) await this.emailVerification.mintAndSend(user, meta);
    return this.issueTokensAndBuildResponse(user, tenant, meta);
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const user = await this.credentials.authenticate(dto, meta);

    // V1.5: block login if email not yet verified. Legacy users (pre-V1.5)
    // were grandfathered in the 20260522 migration so they are not blocked.
    // Accounts opened by a school are not concerned: the school vouches for the
    // address, and nothing ever asks these people to confirm it.
    if (!user.emailVerifiedAt && !isSchoolAccountRole(user.role)) {
      await this.trail.record('auth.login.blocked.email_unverified', {
        userId: user.id,
        tenantId: user.tenantId,
        metadata: { email: user.email },
        ...meta,
      });
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Confirmez votre email avant de vous connecter.',
      });
    }

    const session = await this.openCheckedSession(user, meta);
    if (!session) throw new UnauthorizedException('Invalid credentials');

    await this.trail.record('auth.login.success', {
      userId: user.id,
      tenantId: user.tenantId,
      ...meta,
    });

    return this.buildResponse(user, user.tenant, session.refreshToken);
  }

  async refresh(token: string, meta: RequestMeta): Promise<AuthResponseDto> {
    const result = await this.sessionRenewal.renew(token, meta);
    if ('refused' in result) {
      await this.reportRefusedRefresh(result, meta);
      throw new UnauthorizedException('Invalid or expired refresh token — please log in again');
    }

    const { owner } = result;
    await this.trail.record(result.isWithinGrace ? 'auth.refresh.grace_window' : 'auth.refresh', {
      userId: owner.id,
      tenantId: owner.tenantId,
      metadata: result.isWithinGrace ? { originalTokenId: result.presentedTokenId } : undefined,
      ...meta,
    });
    return this.buildResponse(owner, owner.tenant, result.refreshToken);
  }

  /**
   * Closes the session a refresh token belongs to. Silently succeeds for an
   * unknown, expired or already closed one, so the caller learns nothing.
   */
  async logout(token: string, meta: RequestMeta): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(token) },
    });
    if (stored && (await this.accountSessions.close(stored))) {
      await this.trail.record('auth.logout', {
        userId: stored.userId,
        tenantId: stored.tenantId,
        ...meta,
      });
    }
  }

  /**
   * Resend the email-verification email for the current user. Throws if
   * the user is already verified — avoids spamming on accident.
   */
  async resendVerificationEmail(userId: string, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, ...OPEN_ACCOUNT },
      select: { id: true, email: true, firstName: true, emailVerifiedAt: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.emailVerifiedAt) {
      throw new BadRequestException({
        code: 'EMAIL_ALREADY_VERIFIED',
        message: 'Votre email est déjà confirmé.',
      });
    }
    await this.emailVerification.mintAndSend(
      { id: user.id, email: user.email, firstName: user.firstName },
      meta,
    );
  }

  async me(userId: string): Promise<MeResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, ...OPEN_ACCOUNT },
      include: { tenant: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      user: this.userToDto(user),
      tenant: user.tenant ? this.tenantToDto(user.tenant) : null,
    };
  }

  // ===== Private =====

  private async signAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId: user.tenantId,
      role: user.role,
    };
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiresIn', '15m'),
    });
  }

  /**
   * V7 — Public alias used by DemoLoginService. Wraps the private
   * `issueTokensAndBuildResponse` so callers outside this class can issue
   * tokens for a (user, tenant) pair without going through password check.
   */
  async issueTokens(user: User, meta: RequestMeta): Promise<AuthResponseDto> {
    return this.issueTokensAndBuildResponse(
      user,
      // We rely on the caller passing a user with `tenant` included or null.
      // Cast is safe: TypeScript narrows via the cast and runtime accepts null.
      (user as User & { tenant?: Tenant | null }).tenant ?? null,
      meta,
    );
  }

  /**
   * Opens a session for an account whose password was just checked, unless the
   * password was replaced or the account closed while we were checking.
   */
  private async openCheckedSession(user: User, meta: RequestMeta): Promise<OpenedSession | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: user.id, ...OPEN_ACCOUNT, passwordHash: user.passwordHash },
        data: { lastLoginAt: new Date() },
      });
      return count === 0 ? null : this.accountSessions.open(tx, user, meta);
    });
  }

  private async issueTokensAndBuildResponse(
    user: User,
    tenant: Tenant | null,
    meta: RequestMeta,
  ): Promise<AuthResponseDto> {
    const { refreshToken } = await this.accountSessions.open(this.prisma, user, meta);
    return this.buildResponse(user, tenant, refreshToken);
  }

  private async buildResponse(
    user: User,
    tenant: Tenant | null,
    refreshToken: string,
  ): Promise<AuthResponseDto> {
    return {
      accessToken: await this.signAccessToken(user),
      refreshToken,
      user: this.userToDto(user),
      tenant: tenant ? this.tenantToDto(tenant) : null,
    };
  }

  private async reportRefusedRefresh(refusal: RefusedSession, meta: RequestMeta): Promise<void> {
    const action = REFUSED_REFRESH_AUDIT[refusal.refused];
    if (!action || !refusal.token) return;

    const { id, userId, tenantId } = refusal.token;
    await this.trail.record(action, { userId, tenantId, metadata: { refreshTokenId: id }, ...meta });
    if (refusal.refused === RefusalReason.Stolen) {
      this.logger.warn(
        `Refresh token reuse detected for user=${userId} (tenant=${tenantId}). All sessions revoked.`,
      );
    }
  }

  private userToDto(user: User): UserDto {
    return {
      id: user.id,
      tenantId: user.tenantId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      locale: user.locale,
    };
  }

  private tenantToDto(tenant: Tenant): TenantDto {
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      type: tenant.type,
      locale: tenant.locale,
      timezone: tenant.timezone,
      // V1.6 — pass-through the raw JSONB brand (TenantBrand partial or null).
      // The web layout merges over DEFAULT_BRAND before injecting CSS vars.
      brand: (tenant.brand ?? null) as TenantDto['brand'],
      // GTM — onboarding gate signal for the web.
      status: tenant.status,
      onboardingCompleted: tenant.onboardingCompletedAt !== null,
    };
  }
}
