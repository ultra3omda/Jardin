import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';

import { AllowDuringOnboarding } from '../auth/decorators/allow-during-onboarding.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { MeResponseDto, TenantDto } from '../auth/dto/auth-response.dto';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CloseAccountDto } from './dto/close-account.dto';
import {
  NotificationPreferencesResponseDto,
  UpdateNotificationPreferencesDto,
  UpdatePushTokenDto,
} from './dto/notification-settings.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ExportService, type OwnData } from './export.service';
import { OwnAccountService } from './own-account.service';
import { SessionsService, type SessionListItem } from './sessions.service';
import { UsersService } from './users.service';

/** The routes that check a password take as few tries as the sign-in does. */
const PASSWORD_TRIES = { default: { limit: 10, ttl: 60_000 } };
/** The export reads everything about somebody. */
const EXPORTS = { default: { limit: 3, ttl: 3_600_000 } };

@ApiTags('users')
@ApiBearerAuth('access-token')
// Self-account ops (profile, password, sessions, RGPD export/delete, notif prefs)
// must work regardless of onboarding status — the gate blocks tenant DATA, not a
// user managing their own account.
@AllowDuringOnboarding()
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly ownAccount: OwnAccountService,
    private readonly sessions: SessionsService,
    private readonly exports: ExportService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the authenticated user and tenant (V1.5)' })
  @ApiResponse({ status: 200, type: MeResponseDto })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<MeResponseDto> {
    const { user: u, tenant } = await this.users.findMe(user.id);
    return {
      user: {
        id: u.id,
        tenantId: u.tenantId,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        locale: u.locale,
      },
      tenant: tenant
        ? {
            id: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
            type: tenant.type,
            locale: tenant.locale,
            timezone: tenant.timezone,
            // V1.6 — pass-through raw JSONB brand; web layout merges over DEFAULT_BRAND.
            brand: (tenant.brand ?? null) as TenantDto['brand'],
            // GTM — onboarding gate signal for the web.
            status: tenant.status,
            onboardingCompleted: tenant.onboardingCompletedAt !== null,
          }
        : null,
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the authenticated user profile' })
  @ApiResponse({ status: 200, type: MeResponseDto })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
    @Req() req: Request,
  ): Promise<MeResponseDto> {
    await this.users.updateProfile(user.id, dto, getRequestMeta(req));
    return this.getMe(user);
  }

  @Post('me/password')
  @Throttle(PASSWORD_TRIES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Change the authenticated user password',
    description:
      'Validates the current password, sets the new bcrypt hash, and revokes ALL active sessions including the current one. The client must re-login.',
  })
  @ApiResponse({ status: 204 })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ): Promise<void> {
    await this.ownAccount.changePassword(user.id, dto, getRequestMeta(req));
  }

  @Get('me/sessions')
  @ApiOperation({ summary: 'List active refresh-token sessions for the user' })
  @ApiResponse({ status: 200 })
  async listSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<SessionListItem[]> {
    return this.sessions.list(user, getRequestMeta(req));
  }

  @Delete('me/sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a specific session' })
  @ApiResponse({ status: 204 })
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.sessions.revoke(user, id, getRequestMeta(req));
  }

  // Not a DELETE: it carries the password, and proxies drop the body of a DELETE.
  @Post('me/delete')
  @Throttle(PASSWORD_TRIES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Close the account of the authenticated user',
    description:
      'Asks for the current password again. Marks the user as deleted and revokes all active sessions. The row is preserved for audit purposes.',
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 401, description: 'CURRENT_PASSWORD_INVALID' })
  @ApiResponse({
    status: 409,
    description: 'LAST_ADMIN, LAST_SUPER_ADMIN: nobody else runs the school, or the platform.',
  })
  async closeAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CloseAccountDto,
    @Req() req: Request,
  ): Promise<void> {
    await this.ownAccount.close(user.id, dto.currentPassword, getRequestMeta(req));
  }

  @Post('me/export')
  @Throttle(EXPORTS)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Everything kept about the authenticated user (right of access)',
    description:
      'Returns one JSON document: account and preferences, school, children linked to the account, appointments, invoices, contracts, leave, issued payslips, messages sent, notifications, sessions, last actions, invitations. `about` says in French what it holds and what it does not. Nothing is stored. Three times an hour at most.',
  })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 403, description: 'DEMO_ACCOUNT_SHARED' })
  async exportData(@CurrentUser() user: AuthenticatedUser, @Req() req: Request): Promise<OwnData> {
    return this.exports.exportForUser(user.id, getRequestMeta(req));
  }

  // ───── V10 — Push token & notification preferences ─────

  @Put('me/push-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Register or refresh the Expo push token (V10)',
    description: 'Stores the caller mobile device push token for notification delivery.',
  })
  @ApiResponse({ status: 204 })
  async setPushToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePushTokenDto,
  ): Promise<void> {
    await this.users.setPushToken(user.id, dto.token);
  }

  @Delete('me/push-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Clear the registered Expo push token (V10)',
    description: 'Removes the push token, e.g. on logout or device change.',
  })
  @ApiResponse({ status: 204 })
  async clearPushToken(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.users.clearPushToken(user.id);
  }

  @Get('me/notification-preferences')
  @ApiOperation({ summary: 'Read notification delivery preferences (V10)' })
  @ApiResponse({ status: 200, type: NotificationPreferencesResponseDto })
  async getNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationPreferencesResponseDto> {
    return this.users.getNotificationPreferences(user.id);
  }

  @Patch('me/notification-preferences')
  @ApiOperation({ summary: 'Update notification delivery preferences (V10)' })
  @ApiResponse({ status: 200, type: NotificationPreferencesResponseDto })
  async updateNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ): Promise<NotificationPreferencesResponseDto> {
    return this.users.updateNotificationPreferences(user.id, dto);
  }
}
