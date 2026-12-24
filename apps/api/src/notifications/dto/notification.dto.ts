import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * Local mirror of the Prisma NotificationType enum.
 * Defined here so the DTO compiles even before `prisma generate` has been run
 * for the V8 migration. Must stay in sync with schema.prisma.
 */
export const NotificationType = {
  MESSAGE: 'MESSAGE',
  GRADE: 'GRADE',
  ATTENDANCE: 'ATTENDANCE',
  INVOICE: 'INVOICE',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
  SYSTEM: 'SYSTEM',
  PAYMENT_REMINDER: 'PAYMENT_REMINDER', // G2 — relance impayés
  OBSERVATION: 'OBSERVATION', // G3 — observations
  ACTIVITY_REPORT: 'ACTIVITY_REPORT', // G5 — rapports d'activité
  APPOINTMENT: 'APPOINTMENT', // G6 — rendez-vous
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

/**
 * V8 — Notifications DTOs.
 *
 * Notifications are written by NoticeDeliveryService (no public POST endpoint)
 * and consumed by the authenticated user via GET.
 */

// ─── Input DTOs ───────────────────────────────────────────────────────────────

export class MarkReadDto {
  @ApiPropertyOptional({
    type: [String],
    description:
      'IDs to mark as read. Omit or pass an empty array to mark ALL notifications as read.',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ids?: string[];
}

export class NotificationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    default: false,
    description: 'When true, return only unread notifications',
  })
  @IsOptional()
  // Everything in an address is text, and the pipe turns "false" into true.
  @Transform(({ obj }: { obj: { unreadOnly?: unknown } }) => String(obj.unreadOnly) === 'true')
  @IsBoolean()
  unreadOnly?: boolean;
}

// ─── Response DTOs ────────────────────────────────────────────────────────────

export class NotificationDestinationDto {
  @ApiProperty({ example: '/absences', description: 'Page of the web app, without its language' })
  web!: string;

  @ApiProperty({ type: String, nullable: true, example: '/(app)/parent/payments' })
  mobile!: string | null;
}

export class NotificationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() userId!: string;
  @ApiProperty({ enum: NotificationType }) type!: NotificationType;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiPropertyOptional({ type: Object }) data?: Record<string, unknown> | null;
  @ApiProperty({
    type: NotificationDestinationDto,
    nullable: true,
    description: 'What it is about, for this reader; null when they have no page for it',
  })
  destination!: NotificationDestinationDto | null;
  @ApiPropertyOptional() readAt?: Date | null;
  @ApiProperty() createdAt!: Date;
}

export class ListNotificationsResponseDto {
  @ApiProperty({ type: [NotificationResponseDto] }) items!: NotificationResponseDto[];
  @ApiProperty({ description: 'Total number of matching notifications' }) total!: number;
  @ApiProperty({ description: 'Count of unread notifications for this user' })
  unreadCount!: number;
}

export class UnreadCountResponseDto {
  @ApiProperty({ description: 'Number of unread notifications' }) count!: number;
}
