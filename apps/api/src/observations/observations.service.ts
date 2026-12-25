import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ObservationMediaKind, UserRole, type Observation, type Prisma } from '@prisma/client';

import { childrenOf, schoolOf } from '../attendance/classroom/school-checks';
import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AnnouncedFile, KindOfFile } from '../common/r2/announced-file';
import {
  BulkObservationDto,
  BulkObservationResponseDto,
  CreateObservationDto,
  ListObservationsQueryDto,
  ListObservationsResponseDto,
  MediaUploadUrlResponseDto,
  ObservationFiltersDto,
  ObservationResponseDto,
  UpdateObservationDto,
} from './dto/observations.dto';
import { ObservationNoticesService } from './observation-notices.service';
import { mediaFolderOf, ObservationWritingService } from './observation-writing.service';
import {
  authorsOf,
  canChange,
  toObservationDto,
  WITH_DETAILS,
  type ObservationRow,
} from './observation.mapper';

const MEDIA_TYPES: Record<string, { extension: string; kind: ObservationMediaKind }> = {
  'image/jpeg': { extension: 'jpg', kind: ObservationMediaKind.PHOTO },
  'image/png': { extension: 'png', kind: ObservationMediaKind.PHOTO },
  'image/webp': { extension: 'webp', kind: ObservationMediaKind.PHOTO },
  'video/mp4': { extension: 'mp4', kind: ObservationMediaKind.VIDEO },
  'video/quicktime': { extension: 'mov', kind: ObservationMediaKind.VIDEO },
};
/** A film weighs more than a photo. */
const WEIGHED_AS = {
  [ObservationMediaKind.PHOTO]: 'photo',
  [ObservationMediaKind.VIDEO]: 'film',
} satisfies Record<ObservationMediaKind, KindOfFile>;

/** What a phone that asks for no page gets. */
const PLAIN_LIST_SIZE = 500;

const LAST_OBSERVED_FIRST = [
  { observedAt: 'desc' },
  { id: 'asc' },
] satisfies Prisma.ObservationOrderByWithRelationInput[];

/**
 * G3 — Observations pédagogiques catégorisées, individuelles ou multi-élèves,
 * avec photos/vidéos. Un PARENT ne voit que ses enfants ET visibleToParent=true.
 */
@Injectable()
export class ObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
    private readonly writing: ObservationWritingService,
    private readonly notices: ObservationNoticesService,
    private readonly audit: AuditTrailService,
  ) {}

  async feed(
    { page, pageSize, ...filters }: ListObservationsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListObservationsResponseDto> {
    const where = await this.within(user, filters);
    const [rows, total] = await Promise.all([
      this.prisma.observation.findMany({
        where,
        include: WITH_DETAILS,
        orderBy: LAST_OBSERVED_FIRST,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.observation.count({ where }),
    ]);
    return { items: await this.present(rows, user), total };
  }

  /** The feed without its pages, for the phones that do not know about them. */
  async latest(
    filters: ObservationFiltersDto,
    user: AuthenticatedUser,
  ): Promise<ObservationResponseDto[]> {
    const rows = await this.prisma.observation.findMany({
      where: await this.within(user, filters),
      include: WITH_DETAILS,
      orderBy: LAST_OBSERVED_FIRST,
      take: PLAIN_LIST_SIZE,
    });
    return this.present(rows, user);
  }

  async create(
    { studentId, ...words }: CreateObservationDto,
    user: AuthenticatedUser,
  ): Promise<ObservationResponseDto> {
    const { ids } = await this.writing.write([studentId], words, user, { asGroup: false });
    const row = await this.prisma.observation.findFirstOrThrow({
      where: { tenantId: schoolOf(user), id: { in: ids } },
      include: WITH_DETAILS,
    });
    return toObservationDto(row, await authorsOf(this.prisma, row.tenantId, [row]), user);
  }

  /** Même observation pour N élèves — batchId partagé. */
  async createForGroup(
    { studentIds, ...words }: BulkObservationDto,
    user: AuthenticatedUser,
  ): Promise<BulkObservationResponseDto> {
    const { ids, batchId } = await this.writing.write(studentIds, words, user, { asGroup: true });
    return { batchId, created: ids.length };
  }

  async update(
    id: string,
    dto: UpdateObservationDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ObservationResponseDto> {
    const tenantId = schoolOf(user);
    const { row, isNews } = await this.prisma.$transaction(async (tx) => {
      const stored = await this.findToChange(tx, user, id);
      const changes = {
        category: dto.category ?? undefined,
        title: dto.title?.trim(),
        content: dto.content?.trim(),
        visibleToParent: dto.visibleToParent ?? undefined,
      };
      const row = await tx.observation.update({
        where: { id, tenantId },
        data: changes,
        include: WITH_DETAILS,
      });
      const { fields, values } = describeChanges(stored, changes, {
        show: ['category', 'visibleToParent'],
        hide: ['title', 'content'],
      });
      if (fields.length > 0) {
        await this.keepTrace('observation.updated', stored, { fields, values }, user, meta, tx);
      }
      return { row, isNews: row.visibleToParent && !stored.visibleToParent };
    });
    if (isNews) this.notices.schedule(tenantId, [row]);
    return toObservationDto(row, await authorsOf(this.prisma, tenantId, [row]), user);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const stored = await this.findToChange(tx, user, id);
      await tx.observation.update({
        where: { id, tenantId: stored.tenantId },
        data: { deletedAt: new Date() },
      });
      await this.keepTrace('observation.deleted', stored, {}, user, meta, tx);
    });
  }

  async openMediaUpload(
    file: AnnouncedFile,
    user: AuthenticatedUser,
  ): Promise<MediaUploadUrlResponseDto> {
    const type = MEDIA_TYPES[file.contentType];
    if (!type) {
      throw new BadRequestException({
        code: 'MEDIA_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez une photo (JPEG, PNG, WebP) ou un film (MP4, MOV).',
      });
    }
    const { extension, kind } = type;
    const tenantId = schoolOf(user);
    const place = { tenantId, folder: mediaFolderOf(tenantId) };
    const slot = await this.files.openUpload(place, file, { extension, kind: WEIGHED_AS[kind] });
    return { ...slot, kind };
  }

  /** What the caller may read, narrowed by what they ask for. */
  private async within(
    user: AuthenticatedUser,
    { studentId, classId, category }: ObservationFiltersDto,
  ): Promise<Prisma.ObservationWhereInput> {
    const tenantId = schoolOf(user);
    const asked: Prisma.ObservationWhereInput = {
      tenantId,
      deletedAt: null,
      ...(studentId ? { studentId } : {}),
      ...(classId ? { student: { classId } } : {}),
      ...(category ? { category } : {}),
    };
    if (user.role !== UserRole.PARENT) return asked;
    const children = await childrenOf(this.prisma, tenantId, user.id);
    const ofTheirChildren = { studentId: { in: children.map(({ id }) => id) } };
    return { AND: [asked, ofTheirChildren, { visibleToParent: true }] };
  }

  private async present(
    rows: readonly ObservationRow[],
    user: AuthenticatedUser,
  ): Promise<ObservationResponseDto[]> {
    const authors = await authorsOf(this.prisma, schoolOf(user), rows);
    return rows.map((row) => toObservationDto(row, authors, user));
  }

  /** Two changes of the same observation wait for each other. */
  private async findToChange(
    tx: Prisma.TransactionClient,
    user: AuthenticatedUser,
    id: string,
  ): Promise<Observation> {
    await waitForTurn(tx, `observation:${id}`);
    const stored = await tx.observation.findFirst({
      where: { id, tenantId: schoolOf(user), deletedAt: null },
    });
    if (!stored) {
      throw new NotFoundException({
        code: 'OBSERVATION_NOT_FOUND',
        message: 'Cette observation est introuvable.',
      });
    }
    if (!canChange(user, stored)) {
      throw new ForbiddenException({
        code: 'NOT_OBSERVATION_AUTHOR',
        message:
          'Seuls la personne qui a écrit cette observation et la direction peuvent la changer.',
      });
    }
    return stored;
  }

  /** The author stays on the observation: the trace says who else touched it. */
  private keepTrace(
    action: string,
    { id: observationId, studentId, authorId }: Observation,
    changes: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const metadata = { observationId, studentId, authorId, ...changes };
    return this.audit.record({ action, resource: 'observation', metadata }, user, meta, tx);
  }
}
