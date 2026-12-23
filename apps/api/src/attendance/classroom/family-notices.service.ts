import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';

import { errorKind } from '../../common/logger/error-kind';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';

/**
 * Five families per second for the whole process, whatever the number of
 * classes saved at the same moment: half of what the mail provider accepts.
 */
const PACE_MS = 200;

/** How long the others wait for a family whose mail does not leave. */
const LONGEST_NOTICE_MS = 10_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms).unref());

export interface Family {
  parentUserId: string;
  studentId: string;
  /** First and last name, as a notice writes them. */
  studentName: string;
}

/**
 * Tells the parents of some pupils about what a teacher has just recorded.
 * The notices leave one by one once the request has been saved and answered,
 * so nobody waits for them in class. Best effort: those still waiting when the
 * server stops are lost.
 */
@Injectable()
export class FamilyNoticesService implements OnModuleDestroy {
  private readonly logger = new Logger(FamilyNoticesService.name);
  /** The last call made on each queue, until it is over. */
  private readonly queues = new Map<string, Promise<void>>();
  private isStopping = false;
  private nextTurn = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  onModuleDestroy(): void {
    this.isStopping = true;
  }

  /**
   * Returns at once. `tell` is called for each parent of each of these pupils.
   * Calls that name the same `queue` are dealt with one after the other: parents
   * must not hear of a correction before what it corrects.
   */
  schedule(
    tenantId: string,
    studentIds: readonly string[],
    tell: (family: Family) => Promise<unknown>,
    queue?: string,
  ): void {
    if (studentIds.length === 0) return;
    const tellAll = () => this.tellAll(tenantId, studentIds, tell);
    this.tenantContext.runDetached(() =>
      queue ? this.inTurn(`${tenantId}:${queue}`, tellAll) : tellAll(),
    );
  }

  private async inTurn(queue: string, run: () => Promise<void>): Promise<void> {
    const current = (this.queues.get(queue) ?? Promise.resolve()).then(run);
    this.queues.set(queue, current);
    await current;
    if (this.queues.get(queue) === current) this.queues.delete(queue);
  }

  private async tellAll(
    tenantId: string,
    studentIds: readonly string[],
    tell: (family: Family) => Promise<unknown>,
  ): Promise<void> {
    const families = await this.familiesOf(tenantId, studentIds).catch((err: unknown) => {
      this.logger.error(`No parent told about ${studentIds.length} pupils: ${errorKind(err)}`);
      return [];
    });
    for (const family of families) {
      await this.waitForTurn();
      if (this.isStopping) return;
      const notice = tell(family).catch((err: unknown) => {
        this.logger.error(`Notice failed for userId=${family.parentUserId}: ${errorKind(err)}`);
      });
      await Promise.race([notice, pause(LONGEST_NOTICE_MS)]);
    }
  }

  private async familiesOf(tenantId: string, studentIds: readonly string[]): Promise<Family[]> {
    const links = await this.prisma.parentStudent.findMany({
      where: { tenantId, studentId: { in: [...studentIds] }, parent: { deletedAt: null } },
      select: {
        parentUserId: true,
        studentId: true,
        student: { select: { firstName: true, lastName: true } },
      },
    });
    return links.map(({ parentUserId, studentId, student }) => ({
      parentUserId,
      studentId,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
    }));
  }

  private async waitForTurn(): Promise<void> {
    const now = Date.now();
    const turn = Math.max(now, this.nextTurn);
    this.nextTurn = turn + PACE_MS;
    if (turn > now) await pause(turn - now);
  }
}
