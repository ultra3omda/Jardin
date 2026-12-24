import { Injectable, NotFoundException } from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { destinationOf } from './notification-destinations';
import type {
  ListNotificationsResponseDto,
  NotificationQueryDto,
  NotificationResponseDto,
  UnreadCountResponseDto,
} from './dto/notification.dto';

/**
 * V8 — Notifications service.
 *
 * Invariants enforced:
 *  - Every Prisma query is scoped by tenantId (multi-tenant isolation).
 *  - markRead verifies userId ownership before updating.
 *  - The platform team and sales people belong to no school, and notifications
 *    only exist in a school: they have none, without looking for any.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Query ────────────────────────────────────────────────────────────────

  async findAll(
    { id: userId, tenantId, role }: Pick<AuthenticatedUser, 'id' | 'tenantId' | 'role'>,
    query: NotificationQueryDto,
  ): Promise<ListNotificationsResponseDto> {
    if (!tenantId) return { items: [], total: 0, unreadCount: 0 };

    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(query.limit ?? 20, 100);
    const skip = (page - 1) * limit;

    const where = {
      tenantId,
      userId,
      ...(query.unreadOnly ? { readAt: null } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { tenantId, userId, readAt: null },
      }),
    ]);

    return {
      items: items.map((n) => this.toResponse(n, role)),
      total,
      unreadCount,
    };
  }

  async getUnreadCount(tenantId: string | null, userId: string): Promise<UnreadCountResponseDto> {
    if (!tenantId) return { count: 0 };

    const count = await this.prisma.notification.count({
      where: { tenantId, userId, readAt: null },
    });
    return { count };
  }

  // ─── Mutations ────────────────────────────────────────────────────────────

  /**
   * Mark specific notifications as read.
   * If `ids` is empty or undefined, marks ALL unread notifications for the
   * user as read (convenience "mark all" behaviour).
   *
   * Throws NotFoundException when specific IDs are provided but some are not
   * found / don't belong to the user, to prevent silent no-ops.
   */
  async markRead(tenantId: string, userId: string, ids?: string[]): Promise<void> {
    const now = new Date();

    if (!ids || ids.length === 0) {
      await this.prisma.notification.updateMany({
        where: { tenantId, userId, readAt: null },
        data: { readAt: now },
      });
      return;
    }

    // Verify every requested ID belongs to this user within this tenant.
    const owned = await this.prisma.notification.findMany({
      where: { id: { in: ids }, tenantId, userId },
      select: { id: true },
    });

    if (owned.length !== ids.length) {
      const foundIds = new Set(owned.map((n) => n.id));
      const missing = ids.filter((id) => !foundIds.has(id));
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        ids: missing,
      });
    }

    await this.prisma.notification.updateMany({
      where: { id: { in: ids }, tenantId, userId },
      data: { readAt: now },
    });
  }

  /**
   * Convenience: mark every notification for the user as read.
   */
  async markAllRead(tenantId: string | null, userId: string): Promise<void> {
    if (tenantId) await this.markRead(tenantId, userId);
  }

  /**
   * Single-notification read with ownership check.
   * Used by the controller for `POST /notifications/:id/read`.
   */
  async markOneRead(tenantId: string | null, userId: string, id: string): Promise<void> {
    const notification =
      tenantId &&
      (await this.prisma.notification.findFirst({
        where: { id, tenantId, userId },
        select: { id: true },
      }));
    if (!notification) {
      throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND' });
    }
    await this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private toResponse(n: {
    id: string;
    tenantId: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    data: unknown;
    readAt: Date | null;
    createdAt: Date;
  }, reader: string): NotificationResponseDto {
    const data = n.data as Record<string, unknown> | null;
    return {
      id: n.id,
      tenantId: n.tenantId,
      userId: n.userId,
      type: n.type as NotificationResponseDto['type'],
      title: n.title,
      body: n.body,
      data,
      destination: destinationOf(n.type, data, reader),
      readAt: n.readAt,
      createdAt: n.createdAt,
    };
  }
}
