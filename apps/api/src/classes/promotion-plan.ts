import type { Prisma } from '@prisma/client';

import {
  type LeftBehindPupilDto,
  LeftBehindReason,
  type PromoteDto,
  type PromotionPlanRowDto,
} from './dto/promotion.dto';

/** The target of the pupils who leave the school. */
export const GRADUATED = 'GRADUATED';

export const PLAN_CLASS_SELECT = {
  id: true,
  name: true,
  schoolYear: true,
} satisfies Prisma.ClassSelect;

export const PLAN_PUPIL_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  class: { select: { ...PLAN_CLASS_SELECT, deletedAt: true } },
} satisfies Prisma.StudentSelect;

export type PlanClass = Prisma.ClassGetPayload<{ select: typeof PLAN_CLASS_SELECT }>;
export type PlanPupil = Prisma.StudentGetPayload<{ select: typeof PLAN_PUPIL_SELECT }>;

/** What the direction decided, for the classes and the current pupils of the school. */
export interface Promotion {
  dto: PromoteDto;
  /** Open classes of the source and of the target year. */
  classes: readonly PlanClass[];
  pupils: readonly PlanPupil[];
}

/** Pupils who go together from one class to another, or out of the school. */
export interface PromotionMove {
  fromClassId: string;
  /** A class id, or `GRADUATED`. */
  to: string;
  studentIds: string[];
}

export function countPupils(moves: readonly PromotionMove[]): number {
  return moves.reduce((total, { studentIds }) => total + studentIds.length, 0);
}

function isIn(year: string) {
  return ({ class: current }: PlanPupil): boolean =>
    current !== null && !current.deletedAt && current.schoolYear === year;
}

/** Where a pupil of the source year goes: what was said of them, else of their class. */
function destinationOf(pupil: PlanPupil, { mapping, exceptions = {} }: PromoteDto): string | null {
  return exceptions[pupil.id] || (pupil.class && mapping[pupil.class.id]) || null;
}

export function movesOf({ dto, pupils }: Promotion): PromotionMove[] {
  const moves = new Map<string, PromotionMove>();
  for (const pupil of pupils.filter(isIn(dto.fromYear))) {
    const to = destinationOf(pupil, dto);
    if (!to || !pupil.class) continue;
    const fromClassId = pupil.class.id;
    const key = `${fromClassId}|${to}`;
    const studentIds = [...(moves.get(key)?.studentIds ?? []), pupil.id];
    moves.set(key, { fromClassId, to, studentIds });
  }
  return [...moves.values()];
}

export function targetClassOf({ dto, classes }: Promotion, to: string): PlanClass | null {
  return classes.find(({ id, schoolYear }) => id === to && schoolYear === dto.toYear) ?? null;
}

/** Source classes whose pupils would go to a class that is not there in the target year. */
export function classesWithoutTarget(promotion: Promotion): PlanClass[] {
  const isMissing = ({ to }: PromotionMove) => to !== GRADUATED && !targetClassOf(promotion, to);
  const sources = new Set(
    movesOf(promotion)
      .filter(isMissing)
      .map((move) => move.fromClassId),
  );
  return promotion.classes.filter(({ id }) => sources.has(id));
}

export function planRowsOf(promotion: Promotion): PromotionPlanRowDto[] {
  const { dto, classes, pupils } = promotion;
  return classes
    .filter(({ schoolYear }) => schoolYear === dto.fromYear)
    .map(({ id, name }) => {
      const to = dto.mapping[id] || null;
      const target = to && targetClassOf(promotion, to);
      return {
        fromClassId: id,
        fromClassName: name,
        studentCount: pupils.filter((pupil) => pupil.class?.id === id).length,
        action: to === GRADUATED ? 'GRADUATE' : to ? 'PROMOTE' : 'SKIP',
        toClassId: to === GRADUATED ? null : to,
        toClassName: target ? target.name : null,
        isTargetMissing: to !== null && to !== GRADUATED && !target,
      };
    });
}

/** The current pupils who would not be in a class of the target year, nor gone. */
export function leftBehindBy({ dto, pupils }: Promotion): LeftBehindPupilDto[] {
  return pupils.flatMap((pupil) => {
    const reason = reasonToStay(pupil, dto);
    if (!reason) return [];
    return [
      {
        studentId: pupil.id,
        firstName: pupil.firstName,
        lastName: pupil.lastName,
        className: pupil.class?.name ?? null,
        schoolYear: pupil.class?.schoolYear ?? null,
        reason,
      },
    ];
  });
}

function reasonToStay(pupil: PlanPupil, dto: PromoteDto): LeftBehindReason | null {
  const { class: current } = pupil;
  if (!current) return LeftBehindReason.NO_CLASS;
  if (current.deletedAt) return LeftBehindReason.CLASS_DELETED;
  if (current.schoolYear === dto.fromYear) {
    return destinationOf(pupil, dto) ? null : LeftBehindReason.CLASS_IGNORED;
  }
  return current.schoolYear < dto.toYear ? LeftBehindReason.OTHER_YEAR : null;
}
