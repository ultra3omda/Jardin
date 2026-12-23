import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { schoolOf } from '../evaluations/gradebook-access';
import { refuse } from '../evaluations/gradebook-refusals';
import type {
  CreateSubjectDto,
  ListSubjectsResponseDto,
  SubjectResponseDto,
  UpdateSubjectDto,
} from './dto/subject.dto';

/** What still hangs on a subject. Homework that was removed no longer does. */
const WITH_USES = {
  _count: { select: { evaluations: true, homeworks: { where: { deletedAt: null } } } },
} satisfies Prisma.SubjectInclude;

type SubjectWithUses = Prisma.SubjectGetPayload<{ include: typeof WITH_USES }>;

type SubjectSettings = Partial<
  Pick<SubjectWithUses, 'name' | 'code' | 'emoji' | 'coefficient' | 'levels'>
>;

/** Two subjects of a school cannot share a name. */
function explainDuplicate(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw refuse.subjectNameTaken();
  }
  throw error;
}

/**
 * Subjects of the school. One that was used is archived (`deletedAt`), never
 * deleted: it keeps naming its grades and weighing in the averages.
 */
@Injectable()
export class SubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Creating a subject under an archived name brings that one back, with these settings. */
  async create(
    dto: CreateSubjectDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SubjectResponseDto> {
    const tenantId = schoolOf(user);
    const settings = {
      code: dto.code ?? null,
      emoji: dto.emoji ?? null,
      coefficient: dto.coefficient ?? 1,
      levels: dto.levels ?? [],
    };
    const archived = await this.prisma.subject.findFirst({
      where: { tenantId, name: dto.name, deletedAt: { not: null } },
      include: WITH_USES,
    });
    if (archived) return this.save(archived, settings, false, user, meta);

    const created = await this.prisma.subject
      .create({
        data: { id: createId(), tenantId, name: dto.name, ...settings },
        include: WITH_USES,
      })
      .catch(explainDuplicate);
    return this.toResponse(created);
  }

  /** The subjects in use; the settings screen also asks for the archived ones. */
  async list(
    user: AuthenticatedUser,
    { includeArchived = false } = {},
  ): Promise<ListSubjectsResponseDto> {
    const where: Prisma.SubjectWhereInput = {
      tenantId: schoolOf(user),
      ...(includeArchived ? {} : { deletedAt: null }),
    };
    const items = await this.prisma.subject.findMany({
      where,
      include: WITH_USES,
      orderBy: { name: 'asc' },
    });
    return { items: items.map((s) => this.toResponse(s)), total: items.length };
  }

  async update(
    id: string,
    { archived, ...settings }: UpdateSubjectDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SubjectResponseDto> {
    const existing = await this.find(id, user);
    return this.save(existing, settings, archived ?? existing.deletedAt !== null, user, meta);
  }

  /** Deletes a subject nothing uses. Any other can only be archived. */
  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.find(id, user);
    const { evaluations, homeworks } = existing._count;
    if (evaluations + homeworks > 0) throw refuse.subjectInUse(evaluations, homeworks);

    await this.prisma.$transaction(async (tx) => {
      await tx.subject.delete({ where: { id } });
      const details = { name: existing.name, coefficient: existing.coefficient };
      await this.record(tx, 'subject.deleted', id, details, user, meta);
    });
  }

  private async save(
    existing: SubjectWithUses,
    settings: SubjectSettings,
    isArchived: boolean,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<SubjectResponseDto> {
    const { id, tenantId } = existing;
    const changes = describeChanges(existing, settings, {
      show: ['name', 'code', 'emoji', 'coefficient', 'levels'],
    });
    const isMoved = isArchived !== (existing.deletedAt !== null);
    if (changes.fields.length === 0 && !isMoved) return this.toResponse(existing);

    const saved = await this.prisma
      .$transaction(async (tx) => {
        const trace = (action: string, details: Prisma.InputJsonObject) =>
          this.record(tx, action, id, details, user, meta);
        if (changes.fields.length > 0) await trace('subject.updated', changes);
        if (isMoved && isArchived) {
          // Left in place, it would come back with every change of the subjects of a
          // teacher, and be refused: the screen cannot show an archived subject.
          const { count } = await tx.teacherSubject.deleteMany({
            where: { tenantId, subjectId: id },
          });
          await trace('subject.archived', { name: existing.name, teachers: count });
        }
        if (isMoved && !isArchived) await trace('subject.restored', { name: existing.name });
        return tx.subject.update({
          where: { id },
          data: { ...settings, ...(isMoved ? { deletedAt: isArchived ? new Date() : null } : {}) },
          include: WITH_USES,
        });
      })
      .catch(explainDuplicate);
    return this.toResponse(saved);
  }

  private async find(id: string, user: AuthenticatedUser): Promise<SubjectWithUses> {
    const found = await this.prisma.subject.findFirst({
      where: { id, tenantId: schoolOf(user) },
      include: WITH_USES,
    });
    if (!found) throw refuse.subjectNotFound();
    return found;
  }

  private record(
    tx: Prisma.TransactionClient,
    action: string,
    subjectId: string,
    details: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const metadata = { subjectId, ...details };
    return this.audit.record({ action, resource: 'subject', metadata }, user, meta, tx);
  }

  private toResponse(s: SubjectWithUses): SubjectResponseDto {
    return {
      id: s.id,
      name: s.name,
      code: s.code,
      emoji: s.emoji,
      coefficient: s.coefficient,
      levels: s.levels,
      archivedAt: s.deletedAt,
      isUsed: s._count.evaluations + s._count.homeworks > 0,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }
}
