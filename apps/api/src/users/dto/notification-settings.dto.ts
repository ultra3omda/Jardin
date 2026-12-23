import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { EXPO_PUSH_TOKEN_RE } from '../../common/push/push-tokens.service';
import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

const PUSH_TOKEN_MAX_LENGTH = 255;

/**
 * V10 — Register/refresh the caller's Expo push token (mobile devices).
 * The token is stored on the User row and consumed by ExpoPushService.
 */
export class UpdatePushTokenDto {
  @ApiProperty({
    maxLength: PUSH_TOKEN_MAX_LENGTH,
    description: 'Expo push token (e.g. ExponentPushToken[xxxxxxxx])',
    example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
  })
  @IsString()
  @MaxLength(PUSH_TOKEN_MAX_LENGTH)
  @Matches(EXPO_PUSH_TOKEN_RE, { message: 'token must be an Expo push token' })
  token!: string;
}

/**
 * V10 — Partial update of the caller's notification delivery preferences.
 * Omitted fields are left unchanged. The in-app channel is always on.
 */
export class UpdateNotificationPreferencesDto {
  @ApiPropertyOptional({ description: 'Enable mobile push notifications' })
  @IsOptional()
  @IsJsonBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable email notifications' })
  @IsOptional()
  @IsJsonBoolean()
  emailNotificationsEnabled?: boolean;
}

/** V10 — Current notification preferences for the authenticated user. */
export class NotificationPreferencesResponseDto {
  @ApiProperty({ description: 'Mobile push notifications enabled' })
  pushEnabled!: boolean;

  @ApiProperty({ description: 'Email notifications enabled' })
  emailNotificationsEnabled!: boolean;

  @ApiProperty({ description: 'Whether a push token is currently registered' })
  pushRegistered!: boolean;
}
