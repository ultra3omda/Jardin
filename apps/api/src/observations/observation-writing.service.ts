import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Observation, Prisma } from '@prisma/client';

import { assertPupilsOfSchool, schoolOf } from '../attendance/classroom/school-checks';
import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import type { ObservationMediaRefDto, ObservationWordsDto } from './dto/observations.dto';
import { ObservationNoticesService } from './observation-notices.service';

/**
 * The same words about the same pupil within this time are the same
 * observation: a second click, or a phone that got no answer and tries again.
 */
const SAME_MOMENT_MS = 10 * 60 * 1000;

type Words = Pick<Observation, 'category' | 'title' | 'content' | 'observedAt' | 'visibleToParent'>;

export interface Written {
  ids: string[];
  /** Shared by the observations of a group. */
  batchId: string;
}

/** Where the photos and the films of a school are kept. */
export function mediaFolderOf(tenantId: string): string {
  return `observations/${tenantId}`;
}

function addressesOf(media: readonly { url: string }[]): string {
  return JSON.stringify(media.map(({ url }) => url).sort());
}

/** Writes an observation about some pupils: about all of them or none, and once about each. */
@Injectable()
export class ObservationWritingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
    private readonly notices: ObservationNoticesService,
  ) {}

  async write(
    studentIds: readonly string[],
    { media = [], ...dto }: ObservationWordsDto,
    user: AuthenticatedUser,
    { asGroup }: { asGroup: boolean },
  ): Promise<Written> {
    const tenantId = schoolOf(user);
    const pupils = [...new Set(studentIds)];
    const words: Words = {
      category: dto.category,
      title: dto.title.trim(),
      content: dto.content.trim(),
      observedAt: new Date(dto.observedAt),
      visibleToParent: dto.visibleToParent ?? true,
    };
    const addresses = media.map(({ url }) => url);
    this.files.assertUploaded(addresses, mediaFolderOf(tenantId));

    const { ids, batchId, added } = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `observations:${user.id}`);
      await assertPupilsOfSchool(tx, tenantId, pupils);
      const same = await this.findSame(tx, tenantId, user.id, pupils, words, media);
      const batchId = same.find((row) => row.batchId)?.batchId ?? createId();
      const known = new Set(same.map(({ studentId }) => studentId));
      const added = await this.add(
        tx,
        pupils.filter((id) => !known.has(id)),
        { ...words, tenantId, authorId: user.id, batchId: asGroup ? batchId : null },
        media,
      );
      return { ids: [...same, ...added].map(({ id }) => id), batchId, added };
    });
    if (words.visibleToParent) this.notices.schedule(tenantId, added);
    return { ids, batchId };
  }

  private async findSame(
    tx: Prisma.TransactionClient,
    tenantId: string,
    authorId: string,
    studentIds: string[],
    { observedAt, ...words }: Words,
    media: readonly ObservationMediaRefDto[],
  ): Promise<Observation[]> {
    const rows = await tx.observation.findMany({
      where: {
        ...words,
        tenantId,
        authorId,
        studentId: { in: studentIds },
        observedAt: {
          gte: new Date(observedAt.getTime() - SAME_MOMENT_MS),
          lte: new Date(observedAt.getTime() + SAME_MOMENT_MS),
        },
        deletedAt: null,
      },
      include: { media: { select: { url: true } } },
    });
    return rows.filter((row) => addressesOf(row.media) === addressesOf(media));
  }

  private async add(
    tx: Prisma.TransactionClient,
    studentIds: string[],
    common: Words & Pick<Observation, 'tenantId' | 'authorId' | 'batchId'>,
    media: readonly ObservationMediaRefDto[],
  ): Promise<Pick<Observation, 'id' | 'studentId' | 'title' | 'createdAt'>[]> {
    const createdAt = new Date();
    const rows = studentIds.map((studentId) => ({
      ...common,
      id: createId(),
      studentId,
      createdAt,
    }));
    await tx.observation.createMany({ data: rows });
    await tx.observationMedia.createMany({
      data: rows.flatMap(({ id: observationId, tenantId }) =>
        media.map(({ kind, url }) => ({ id: createId(), tenantId, observationId, kind, url })),
      ),
    });
    return rows;
  }
}
