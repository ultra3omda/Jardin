import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const UNIQUE_VIOLATION = 'P2002';

/** What to read of the row that already holds a unique key. */
export const TWIN_SELECT = { id: true, deletedAt: true } as const;

interface Twin {
  id: string;
  deletedAt: Date | null;
}

interface CreateOrReviveSteps<Row> {
  /** Answered when the entry already exists and was not removed. */
  duplicateCode: string;
  /** The row holding the unique key of the new entry, removed or not. */
  twin: Twin | null;
  create: () => Promise<Row>;
  /**
   * Gives the removed row the whole new content: a field left out would bring
   * back what was deleted. Must match removed rows only.
   */
  revive: (id: string) => Promise<Prisma.BatchPayload>;
  read: (id: string) => Promise<Row>;
}

/**
 * Creates an entry whose unique key may still be held by a removed row (one
 * health record per pupil, one menu per day…): that row then comes back.
 *
 * The key is looked up before inserting: a failed insert would abort the
 * transaction the whole request may run in. The violation is still caught, for
 * two people creating the same entry at the same time.
 */
export async function createOrRevive<Row>(steps: CreateOrReviveSteps<Row>): Promise<Row> {
  const { twin, duplicateCode } = steps;
  const duplicate = (): BadRequestException => new BadRequestException({ code: duplicateCode });

  if (twin) {
    const { count } = twin.deletedAt ? await steps.revive(twin.id) : { count: 0 };
    if (count === 0) throw duplicate();
    return steps.read(twin.id);
  }
  try {
    return await steps.create();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION) {
      throw duplicate();
    }
    throw error;
  }
}
