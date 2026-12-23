import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Bulletin, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { schoolOf } from '../evaluations/gradebook-access';
import { type BulletinSnapshot, readSnapshot, saysTheSame } from './bulletin-snapshot';

export type IssueOutcome = 'issued' | 'reissued' | 'unchanged';

export interface IssuedCard {
  outcome: IssueOutcome;
  bulletin: Bulletin;
}

/** Long enough for the cards of a large class. */
const ISSUE_TIMEOUT_MS = 30_000;

/** What a card said before it was replaced: enough to answer a family who kept a copy. */
function whatItSaid(card: Bulletin): Prisma.InputJsonObject {
  const snapshot = readSnapshot(card.data);
  return {
    generatedAt: card.generatedAt.toISOString(),
    generatedById: card.generatedById,
    overallAverage: snapshot?.overallAverage ?? null,
    subjects: (snapshot?.subjects ?? []).map(({ subjectId, average }) => ({ subjectId, average })),
  };
}

/** The only writer of report cards. */
@Injectable()
export class BulletinIssuerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /**
   * Issues these cards, all or none. A card that would say the same keeps its
   * date and its author: asking for it again is not issuing it again.
   */
  async issue(
    drafts: readonly BulletinSnapshot[],
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<IssuedCard[]> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(
      async (tx) => {
        const cards: IssuedCard[] = [];
        for (const draft of drafts)
          cards.push(await this.issueOne(tx, tenantId, draft, user, meta));
        return cards;
      },
      { timeout: ISSUE_TIMEOUT_MS },
    );
  }

  private async issueOne(
    tx: Prisma.TransactionClient,
    tenantId: string,
    draft: BulletinSnapshot,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<IssuedCard> {
    const target = { studentId: draft.student.id, gradePeriodId: draft.period.id };
    const existing = await tx.bulletin.findFirst({ where: { tenantId, ...target } });
    if (existing && saysTheSame(existing.data, draft)) {
      return { outcome: 'unchanged', bulletin: existing };
    }
    const content = {
      data: draft,
      generatedById: user.id,
      generatedAt: new Date(draft.generatedAt),
    };
    const bulletin = await tx.bulletin.upsert({
      where: { unique_bulletin_per_student_period: target },
      create: { id: createId(), tenantId, ...target, ...content },
      update: content,
    });
    await this.audit.record(
      {
        action: existing ? 'bulletin.reissued' : 'bulletin.issued',
        resource: 'bulletin',
        metadata: {
          bulletinId: bulletin.id,
          ...target,
          overallAverage: draft.overallAverage,
          ...(existing ? { previous: whatItSaid(existing) } : {}),
        },
      },
      user,
      meta,
      tx,
    );
    return { outcome: existing ? 'reissued' : 'issued', bulletin };
  }
}
