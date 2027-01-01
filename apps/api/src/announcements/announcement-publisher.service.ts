import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { type Announcement, type Prisma, TenantStatus, UserRole } from '@prisma/client';

import { errorKind } from '../common/logger/error-kind';
import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NoticeDeliveryService } from '../notifications/delivery/notice-delivery.service';
import { audienceWhere } from './announcement-audience';

/** How often the announcements whose time has come are looked for. */
const ROUND_MS = 60 * 1000;

/** What a server stopped for longer than this did not announce is news no more. */
const TOO_OLD_MS = 3 * 24 * 60 * 60 * 1000;

const createdMark = (announcementId: string): string => `announcement-created-${announcementId}`;
const announcedMark = (announcementId: string): string =>
  `announcement-announced-${announcementId}`;

/**
 * Tells people about each announcement when its time comes, a single time.
 *
 * Two lines of the audit trail, whose ids follow from the one of the
 * announcement, say where it stands: `announcement.created`, written with it, and
 * `announcement.announced`, written with the notifications. An announcement
 * without the first one was told on the day it was written, by an earlier version.
 */
@Injectable()
export class AnnouncementPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AnnouncementPublisher.name);
  private rounds?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly delivery: NoticeDeliveryService,
  ) {}

  onModuleInit(): void {
    this.rounds = setInterval(() => void this.announceDue(), ROUND_MS).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.rounds);
  }

  /** To be written in the transaction that creates the announcement. */
  async recordCreation(
    { id, tenantId, authorId, audience, publishAt }: Announcement,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        id: createdMark(id),
        tenantId,
        userId: authorId,
        action: 'announcement.created',
        resource: 'announcement',
        metadata: { announcementId: id, audience, publishAt: publishAt.toISOString() },
      },
    });
  }

  /** Every announcement of every school whose time has come. Never throws. */
  async announceDue(now: Date = new Date()): Promise<void> {
    const due: Prisma.AnnouncementWhereInput = {
      deletedAt: null,
      publishAt: { gt: new Date(now.getTime() - TOO_OLD_MS), lte: now },
    };
    try {
      const schools = await this.prisma.tenant.findMany({
        where: {
          deletedAt: null,
          status: { not: TenantStatus.SUSPENDED },
          announcements: { some: due },
        },
        select: { id: true },
      });
      for (const { id } of schools) await this.inSchool(id, () => this.announceIn(id, due, now));
    } catch (err) {
      this.logger.error(`Announcements not looked for: ${errorKind(err)}`);
    }
  }

  /** Tells its readers when its time has come, unless they know already. Never throws. */
  async announceIfDue(announcement: Announcement, now: Date = new Date()): Promise<void> {
    const { id, tenantId, publishAt } = announcement;
    try {
      if (publishAt > now || !(await this.isWaiting(announcement))) return;
      const readers = await this.readersOf(announcement);
      await this.delivery.tellOnce(
        tenantId,
        readers,
        { subject: 'announcement', title: announcement.title, announcementId: id },
        {
          id: announcedMark(id),
          action: 'announcement.announced',
          resource: 'announcement',
          metadata: { announcementId: id, readers: readers.length },
        },
      );
    } catch (err) {
      // The next round tries again: nothing says that it has been announced.
      this.logger.error(`Announcement ${id} not announced: ${errorKind(err)}`);
    }
  }

  private async announceIn(
    tenantId: string,
    due: Prisma.AnnouncementWhereInput,
    now: Date,
  ): Promise<void> {
    const announcements = await this.prisma.announcement.findMany({
      where: { ...due, tenantId },
      orderBy: { publishAt: 'asc' },
    });
    for (const announcement of announcements) await this.announceIfDue(announcement, now);
  }

  /** On behalf of nobody, and within the limits of one school like any request. */
  private inSchool(tenantId: string, work: () => Promise<void>): Promise<void> {
    return this.tenantContext.run(
      { tenantId, userId: 'system', role: UserRole.SCHOOL_ADMIN, skipTenantFilter: false },
      work,
    );
  }

  private async isWaiting({ id, tenantId }: Announcement): Promise<boolean> {
    const marks = await this.prisma.auditLog.findMany({
      where: { tenantId, id: { in: [createdMark(id), announcedMark(id)] } },
      select: { id: true },
    });
    return marks.length === 1 && marks[0]!.id === createdMark(id);
  }

  private async readersOf({ tenantId, audience, authorId }: Announcement): Promise<string[]> {
    const readers = await this.prisma.user.findMany({
      where: { tenantId, ...OPEN_ACCOUNT, id: { not: authorId }, ...audienceWhere(audience) },
      select: { id: true },
    });
    return readers.map(({ id }) => id);
  }
}
