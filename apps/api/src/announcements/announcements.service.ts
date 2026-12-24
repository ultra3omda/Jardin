import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type Announcement, AnnouncementKind, type Prisma } from '@prisma/client';

import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { pageOf, type PageQueryDto } from '../student-health/shared/list-page';
import { announcementsReadableBy, isDirection } from './announcement-audience';
import { AnnouncementPublisher } from './announcement-publisher.service';
import { circularFolder } from './circular-folder';
import type {
  AnnouncementResponseDto,
  CreateAnnouncementDto,
  ListAnnouncementsResponseDto,
  UpdateAnnouncementDto,
} from './dto/announcement.dto';

const WITH_AUTHOR = {
  author: { select: { firstName: true, lastName: true } },
} satisfies Prisma.AnnouncementInclude;

type Row = Prisma.AnnouncementGetPayload<{ include: typeof WITH_AUTHOR }>;

/** With the document it has already, when it has one. */
type CircularToBe = Pick<Announcement, 'tenantId' | 'kind'> &
  Partial<Pick<Announcement, 'attachmentUrl'>>;

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publisher: AnnouncementPublisher,
    private readonly tenantContext: TenantContextService,
    private readonly auditTrail: AuditTrailService,
    private readonly files: SchoolFilesService,
  ) {}

  async list(query: PageQueryDto, user: AuthenticatedUser): Promise<ListAnnouncementsResponseDto> {
    const where: Prisma.AnnouncementWhereInput = {
      tenantId: schoolOf(user),
      deletedAt: null,
      ...announcementsReadableBy(user),
    };
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        include: WITH_AUTHOR,
        orderBy: [{ publishAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.announcement.count({ where }),
    ]);
    return { items: rows.map(toResponse), total, page, pageSize };
  }

  async create(
    dto: CreateAnnouncementDto,
    user: AuthenticatedUser,
  ): Promise<AnnouncementResponseDto> {
    const tenantId = schoolOf(user);
    const kind = dto.kind ?? AnnouncementKind.NEWS;
    const attachmentUrl = this.documentOf({ tenantId, kind }, dto.attachmentUrl);
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.announcement.create({
        data: {
          id: createId(),
          tenantId,
          authorId: user.id,
          title: dto.title,
          body: dto.body,
          audience: dto.audience,
          kind,
          attachmentUrl,
          publishAt: dto.publishAt ? new Date(dto.publishAt) : new Date(),
        },
        include: WITH_AUTHOR,
      });
      await this.publisher.recordCreation(created, tx);
      return created;
    });
    this.tenantContext.runDetached(() => this.publisher.announceIfDue(row));
    return toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateAnnouncementDto,
    user: AuthenticatedUser,
  ): Promise<AnnouncementResponseDto> {
    const existing = await this.findToChange(id, user);
    const { publishAt, kind, attachmentUrl, ...text } = dto;
    const changesDocument = kind !== undefined || attachmentUrl !== undefined;
    const newKind = kind ?? existing.kind;

    const row = await this.prisma.announcement.update({
      where: { id },
      data: {
        ...text,
        ...(publishAt !== undefined && { publishAt: new Date(publishAt) }),
        ...(changesDocument && {
          kind: newKind,
          attachmentUrl: this.documentOf(
            { ...existing, kind: newKind },
            attachmentUrl === undefined ? existing.attachmentUrl : attachmentUrl,
          ),
        }),
      },
      include: WITH_AUTHOR,
    });
    // Brought forward, it may be due now. Once announced, a correction tells nobody.
    this.tenantContext.runDetached(() => this.publisher.announceIfDue(row));
    return toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    const { title, authorId } = await this.findToChange(id, user);
    await this.prisma.$transaction(async (tx) => {
      await tx.announcement.update({ where: { id }, data: { deletedAt: new Date() } });
      const metadata = { announcementId: id, title, authorId };
      const event = { action: 'announcement.deleted', resource: 'announcement', metadata };
      await this.auditTrail.record(event, user, meta, tx);
    });
  }

  /**
   * A circular is a document with a few words around it; a piece of news has none.
   * Families open it: it must be a file sent to our own storage, for this school.
   */
  private documentOf(
    { tenantId, kind, attachmentUrl: current }: CircularToBe,
    chosen: string | null = null,
  ): string | null {
    if (kind === AnnouncementKind.NEWS) return null;
    if (!chosen) {
      throw new BadRequestException({
        code: 'CIRCULAR_NEEDS_DOCUMENT',
        message: 'Joignez le document PDF de la circulaire.',
      });
    }
    if (chosen === current || this.files.isUploaded(chosen, circularFolder(tenantId)))
      return chosen;
    throw new BadRequestException({
      code: 'ATTACHMENT_URL_FORBIDDEN',
      message: "Cette pièce jointe n'a pas été envoyée depuis Klasso. Ajoutez-la de nouveau.",
    });
  }

  /** The announcement, when the caller wrote it or belongs to the direction. */
  private async findToChange(id: string, user: AuthenticatedUser): Promise<Announcement> {
    const announcement = await this.prisma.announcement.findFirst({
      where: { id, tenantId: schoolOf(user), deletedAt: null },
    });
    if (!announcement) {
      throw new NotFoundException({
        code: 'ANNOUNCEMENT_NOT_FOUND',
        message: "Cette annonce n'existe pas ou a été supprimée.",
      });
    }
    if (announcement.authorId !== user.id && !isDirection(user.role)) {
      throw new ForbiddenException({
        code: 'ANNOUNCEMENT_NOT_YOURS',
        message:
          "Seuls l'auteur de cette annonce et la direction peuvent la modifier ou la supprimer.",
      });
    }
    return announcement;
  }
}

function schoolOf(user: AuthenticatedUser): string {
  if (!user.tenantId) {
    throw new ForbiddenException({
      code: 'TENANT_REQUIRED',
      message: "Ce compte n'est rattaché à aucun établissement.",
    });
  }
  return user.tenantId;
}

function toResponse(row: Row): AnnouncementResponseDto {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    audience: row.audience,
    kind: row.kind,
    attachmentUrl: row.attachmentUrl,
    authorId: row.authorId,
    authorName: `${row.author.firstName} ${row.author.lastName}`,
    publishAt: row.publishAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
