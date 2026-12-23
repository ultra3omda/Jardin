import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';

/**
 * Five families per second for the whole process, whatever the number of
 * classes saved at the same moment: half of what the mail provider accepts.
 */
const PACE_MS = 200;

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
  private isStopping = false;
  private nextTurn = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  onModuleDestroy(): void {
    this.isStopping = true;
  }

  /** Returns at once. `tell` is called for each parent of each of these pupils. */
  schedule(
    tenantId: string,
    studentIds: readonly string[],
    tell: (family: Family) => Promise<unknown>,
  ): void {
    if (studentIds.length === 0) return;
    this.tenantContext.runDetached(() => this.tellAll(tenantId, studentIds, tell));
  }

  private async tellAll(
    tenantId: string,
    studentIds: readonly string[],
    tell: (family: Family) => Promise<unknown>,
  ): Promise<void> {
    for (const family of await this.familiesOf(tenantId, studentIds)) {
      await this.waitForTurn();
      if (this.isStopping) return;
      await tell(family).catch((err: unknown) => {
        this.logger.error(`Notice failed for userId=${family.parentUserId}: ${String(err)}`);
      });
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
    if (turn > now) await new Promise((resolve) => setTimeout(resolve, turn - now).unref());
  }
}
