import { BadRequestException, Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Homework, Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AnnouncedFile } from '../common/r2/announced-file';
import type {
  CreateHomeworkDto,
  HomeworkAttachmentUploadResponseDto,
  HomeworkResponseDto,
  ListHomeworkQueryDto,
  ListHomeworkResponseDto,
  UpdateHomeworkDto,
} from './dto/homework.dto';
import {
  assertSubjectOfSchool,
  assertTeaches,
  findHomework,
  OF_LIVE_CLASS,
  reachOf,
  turnOf,
} from './homework-access';
import { countSubmissions, toHomeworkDto, WITH_NAMES } from './homework.mapper';

const ATTACHMENT_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/** A choice sent by a form: undefined leaves it as it is, null or '' takes it away. */
type Choice = string | null | undefined;

function attachmentsOf(tenantId: string): string {
  return `homework/${tenantId}`;
}

@Injectable()
export class HomeworkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
    private readonly audit: AuditTrailService,
  ) {}

  async create(dto: CreateHomeworkDto, user: AuthenticatedUser): Promise<HomeworkResponseDto> {
    const tenantId = schoolOf(user);
    await assertTeaches(this.prisma, user, dto.classId);
    const row = await this.prisma.homework.create({
      data: {
        id: createId(),
        tenantId,
        classId: dto.classId,
        subjectId: await this.checkSubject(this.prisma, tenantId, dto.subjectId),
        createdById: user.id,
        title: dto.title.trim(),
        instructions: dto.instructions.trim(),
        attachmentUrl: this.checkAttachment(tenantId, dto.attachmentUrl),
        dueDate: toDateColumn(dto.dueDate),
      },
      include: WITH_NAMES,
    });
    return toHomeworkDto(row);
  }

  /** The latest school year first, then the last due first. */
  async list(
    { classId, page, pageSize }: ListHomeworkQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListHomeworkResponseDto> {
    const tenantId = schoolOf(user);
    const where: Prisma.HomeworkWhereInput = {
      tenantId,
      deletedAt: null,
      ...(classId ? { classId } : {}),
      AND: [OF_LIVE_CLASS, reachOf(user)],
    };
    const [rows, total] = await Promise.all([
      this.prisma.homework.findMany({
        where,
        include: WITH_NAMES,
        orderBy: [{ class: { schoolYear: 'desc' } }, { dueDate: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.homework.count({ where }),
    ]);
    const ids = rows.map(({ id }) => id);
    const counts = await countSubmissions(this.prisma, tenantId, ids);
    return { items: rows.map((row) => toHomeworkDto(row, counts.get(row.id))), total };
  }

  async update(
    id: string,
    dto: UpdateHomeworkDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<HomeworkResponseDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, turnOf(id));
      const stored = await findHomework(tx, user, id);
      const changes = {
        title: dto.title?.trim(),
        instructions: dto.instructions?.trim(),
        dueDate: dto.dueDate ? toDateColumn(dto.dueDate) : undefined,
        classId: await this.checkMove(tx, user, stored, dto.classId),
        subjectId: await this.checkSubject(tx, tenantId, dto.subjectId, stored.subjectId),
        attachmentUrl: this.checkAttachment(tenantId, dto.attachmentUrl, stored.attachmentUrl),
      };
      const row = await tx.homework.update({
        where: { id, tenantId },
        data: changes,
        include: WITH_NAMES,
      });
      const { fields, values } = describeChanges(stored, changes, {
        show: ['title', 'dueDate', 'classId', 'subjectId'],
        hide: ['instructions', 'attachmentUrl'],
      });
      if (fields.length > 0) {
        const metadata = { homeworkId: id, fields, values };
        const event = { action: 'homework.updated', resource: 'homework', metadata };
        await this.audit.record(event, user, meta, tx);
      }
      return toHomeworkDto(row, (await countSubmissions(tx, tenantId, [id])).get(id));
    });
  }

  /** Works for a deleted class as well: its homework must not stay behind. */
  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const { title, classId } = await findHomework(tx, user, id, {});
      await tx.homework.update({ where: { id, tenantId }, data: { deletedAt: new Date() } });
      const metadata = { homeworkId: id, title, classId };
      const event = { action: 'homework.deleted', resource: 'homework', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }

  openAttachmentUpload(
    file: AnnouncedFile,
    user: AuthenticatedUser,
  ): Promise<HomeworkAttachmentUploadResponseDto> {
    const tenantId = schoolOf(user);
    const extension = ATTACHMENT_EXTENSIONS[file.contentType];
    if (!extension) {
      throw new BadRequestException({
        code: 'ATTACHMENT_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez un fichier PDF, ou une photo au format JPEG, PNG ou WebP.',
      });
    }
    const place = { tenantId, folder: attachmentsOf(tenantId) };
    return this.files.openUpload(place, file, { extension, kind: 'document' });
  }

  /** The class can be corrected as long as nobody has handed anything in. */
  private async checkMove(
    tx: Prisma.TransactionClient,
    user: AuthenticatedUser,
    { id, tenantId, classId }: Homework,
    chosen: Choice,
  ): Promise<string | undefined> {
    if (!chosen || chosen === classId) return undefined;
    await assertTeaches(tx, user, chosen);
    if ((await countSubmissions(tx, tenantId, [id])).size === 0) return chosen;
    throw new BadRequestException({
      code: 'HOMEWORK_ALREADY_TRACKED',
      message:
        "Des rendus sont déjà notés pour ce devoir. Créez-en un nouveau pour l'autre classe.",
    });
  }

  /** A subject deleted since stays on the homework: only a new choice is checked. */
  private async checkSubject(
    db: Prisma.TransactionClient,
    tenantId: string,
    chosen: Choice,
    current: string | null = null,
  ): Promise<Choice> {
    if (chosen === undefined) return undefined;
    if (!chosen) return null;
    if (chosen !== current) await assertSubjectOfSchool(db, tenantId, chosen);
    return chosen;
  }

  /** Parents open this address: it must be a file sent to our own storage. */
  private checkAttachment(tenantId: string, chosen: Choice, current: string | null = null): Choice {
    if (chosen === undefined) return undefined;
    if (!chosen) return null;
    if (chosen === current || this.files.isUploaded(chosen, attachmentsOf(tenantId))) return chosen;
    throw new BadRequestException({
      code: 'ATTACHMENT_URL_FORBIDDEN',
      message: "Cette pièce jointe n'a pas été envoyée depuis Klasso. Ajoutez-la de nouveau.",
    });
  }
}
