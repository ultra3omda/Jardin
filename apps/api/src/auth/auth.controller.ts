import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { AuthService } from './auth.service';
import { AllowDuringOnboarding } from './decorators/allow-during-onboarding.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthResponseDto, MeResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { EmailVerificationService } from './email-verification.service';
import { PasswordRecoveryService } from './password-recovery.service';
import { getRequestMeta } from './utils/request-meta.utils';

@ApiTags('auth')
@AllowDuringOnboarding() // logout / refresh / me must work mid-onboarding
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly emailVerification: EmailVerificationService,
    private readonly passwordRecovery: PasswordRecoveryService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new tenant and its initial school_admin user' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  async register(@Body() dto: RegisterDto, @Req() req: Request): Promise<AuthResponseDto> {
    return this.auth.register(dto, getRequestMeta(req));
  }

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthResponseDto> {
    return this.auth.login(dto, getRequestMeta(req));
  }

  @Public()
  @Post('refresh')
  // Legit clients refresh often (token TTL is short), so keep this generous
  // but bounded to curb token-stuffing.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a new access token' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async refresh(@Body() dto: RefreshDto, @Req() req: Request): Promise<AuthResponseDto> {
    return this.auth.refresh(dto.refreshToken, getRequestMeta(req));
  }

  @Public()
  @Post('logout')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Close the session a refresh token belongs to',
    description:
      'Public: holding the refresh token is the proof. Always answers 204, including for an unknown, expired or already closed session.',
  })
  @ApiResponse({ status: 204 })
  async logout(@Body() dto: LogoutDto, @Req() req: Request): Promise<void> {
    return this.auth.logout(dto.refreshToken, getRequestMeta(req));
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Return the authenticated user and their tenant' })
  @ApiResponse({ status: 200, type: MeResponseDto })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<MeResponseDto> {
    return this.auth.me(user.id);
  }

  @Public()
  @Post('email/verify')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Consume an email verification token (V1.5)' })
  @ApiResponse({ status: 200 })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
  ): Promise<{ verified: true; userId: string }> {
    const { userId } = await this.emailVerification.consume(dto.token, getRequestMeta(req));
    return { verified: true, userId };
  }

  @Post('email/resend')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Resend the email verification email for the current user' })
  @ApiResponse({ status: 204 })
  async resendVerificationEmail(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<void> {
    await this.auth.resendVerificationEmail(user.id, getRequestMeta(req));
  }

  @Public()
  @Post('password/forgot')
  // Tight: each call may send an email (Resend quota) and the anti-enumeration
  // 204 must not become a free email-spam vector.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Request a password reset link (V1.5)',
    description:
      'Always returns 204 regardless of whether the email matches an account — anti-enumeration. If the email matches, a reset link is emailed.',
  })
  @ApiResponse({ status: 204 })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request): Promise<void> {
    await this.passwordRecovery.forgot(dto.email, dto.tenantSlug, getRequestMeta(req));
  }

  @Public()
  @Post('password/reset')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Consume a password reset token and set a new password (V1.5)',
    description:
      'On success, the new password is set and ALL active refresh tokens for that user are revoked — every existing session must log in again.',
  })
  @ApiResponse({ status: 200 })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: Request,
  ): Promise<{ success: true; userId: string }> {
    const { userId } = await this.passwordRecovery.reset(
      dto.token,
      dto.newPassword,
      getRequestMeta(req),
    );
    return { success: true, userId };
  }
}
