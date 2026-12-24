import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type Prisma, StudentStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NO_CLASS } from '../students/student-changes';
import { CURRENT_STUDENT } from '../students/student-roster';
import type { PromoteDto, PromotionPreviewDto, PromotionResultDto } from './dto/promotion.dto';
import {
  classesWithoutTarget,
  countPupils,
  GRADUATED,
  leftBehindBy,
  movesOf,
  PLAN_CLASS_SELECT,
  PLAN_PUPIL_SELECT,
  planRowsOf,
  type Promotion,
  type PromotionMove,
  targetClassOf,
} from './promotion-plan';
import { lockPromotions, PROMOTION_COMMITTED, PROMOTION_TRANSACTION } from './promotion-trace';

/**
 * G7 — Passage de classe : promotion en masse d'élèves d'une année vers la
 * suivante (mapping classe→classe), avec règle de sortie (→ ALUMNI).
 * `preview` calcule le plan sans écrire ; `commit` exécute en transaction.
 */
@Injectable()
export class PromotionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Calcule le plan sans rien écrire. */
  async preview(tenantId: string, dto: PromoteDto): Promise<PromotionPreviewDto> {
    const promotion = await loadPromotion(this.prisma, tenantId, dto);
    return {
      plan: planRowsOf(promotion),
      total: countPupils(movesOf(promotion)),
      leftBehind: leftBehindBy(promotion),
    };
  }

  /** Exécute la promotion en transaction et journalise qui est parti d'où. */
  async commit(
    tenantId: string,
    actor: AuthenticatedUser,
    dto: PromoteDto,
    meta?: RequestMeta,
  ): Promise<PromotionResultDto> {
    return this.prisma.$transaction(async (tx) => {
      await lockPromotions(tx, tenantId);
      const promotion = await loadPromotion(tx, tenantId, dto);
      const moves = movesOf(promotion);
      refuseUnlessReady(promotion, moves);

      for (const { to, studentIds } of moves) {
        const target = targetClassOf(promotion, to);
        await tx.student.updateMany({
          where: { tenantId, id: { in: studentIds } },
          data: target
            ? { classId: target.id, classroom: target.name }
            : { ...NO_CLASS, status: StudentStatus.ALUMNI },
        });
      }

      const { fromYear, toYear, mapping } = dto;
      const promoted = countPupils(moves);
      const { id: logId } = await tx.classPromotionLog.create({
        data: {
          id: createId(),
          tenantId,
          fromYear,
          toYear,
          mapping,
          studentCount: promoted,
          executedById: actor.id,
        },
      });
      await this.audit.record(
        {
          action: PROMOTION_COMMITTED,
          resource: 'class',
          metadata: {
            promotionLogId: logId,
            fromYear,
            toYear,
            moves: moves.map((move) => ({ ...move })),
          },
        },
        actor,
        meta,
        tx,
      );
      return {
        promoted,
        graduated: countPupils(moves.filter(({ to }) => to === GRADUATED)),
        logId,
      };
    }, PROMOTION_TRANSACTION);
  }
}

type Db = Pick<Prisma.TransactionClient, 'class' | 'student'>;

async function loadPromotion(db: Db, tenantId: string, dto: PromoteDto): Promise<Promotion> {
  if (dto.fromYear === dto.toYear) {
    throw new BadRequestException({
      code: 'SAME_SCHOOL_YEAR',
      message: "L'année de départ et l'année d'arrivée doivent être différentes.",
    });
  }
  await refuseStrangers(db, tenantId, dto);
  const classes = await db.class.findMany({
    where: { tenantId, schoolYear: { in: [dto.fromYear, dto.toYear] }, deletedAt: null },
    select: PLAN_CLASS_SELECT,
    orderBy: [{ level: 'asc' }, { name: 'asc' }],
  });
  const pupils = await db.student.findMany({
    where: { tenantId, ...CURRENT_STUDENT },
    select: PLAN_PUPIL_SELECT,
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  });
  return { dto, classes, pupils };
}

/** Every class and every pupil a request names is of this school: none is passed over in silence. */
async function refuseStrangers(
  db: Db,
  tenantId: string,
  { mapping, exceptions = {} }: PromoteDto,
): Promise<void> {
  const targets = [...Object.values(mapping), ...Object.values(exceptions)];
  const classIds = new Set([
    ...Object.keys(mapping),
    ...targets.filter((to) => to && to !== GRADUATED),
  ]);
  const ours = await db.class.count({ where: { tenantId, id: { in: [...classIds] } } });
  if (ours < classIds.size) {
    throw new NotFoundException({
      code: 'CLASS_NOT_FOUND',
      message: "Une des classes choisies n'existe pas dans cet établissement.",
    });
  }

  const studentIds = Object.keys(exceptions);
  const pupils = await db.student.count({ where: { tenantId, id: { in: studentIds } } });
  if (pupils < studentIds.length) {
    throw new NotFoundException({
      code: 'STUDENT_NOT_FOUND',
      message: "Un des élèves choisis n'existe pas dans cet établissement.",
    });
  }
}

function refuseUnlessReady(promotion: Promotion, moves: readonly PromotionMove[]): void {
  const lost = classesWithoutTarget(promotion).map(({ name }) => name);
  if (lost.length > 0) {
    throw new BadRequestException({
      code: 'TARGET_CLASS_NOT_FOUND',
      message: `La classe d'arrivée choisie pour ${lost.join(', ')} n'existe pas en ${promotion.dto.toYear}. Aucun élève n'a changé de classe.`,
    });
  }
  if (moves.length === 0) {
    throw new BadRequestException({
      code: 'NOTHING_TO_PROMOTE',
      message: 'Aucun élève à faire passer dans les classes choisies.',
    });
  }
}
