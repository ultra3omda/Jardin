import { currentSchoolYear } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import type { Class, Prisma } from '@prisma/client';

/** A class as a pupil refers to it: `name` is what gets copied on their file. */
export type ClassRef = Pick<Class, 'id' | 'name'>;

type Db = Pick<Prisma.TransactionClient, 'class' | 'tenant'>;

/** The phone app shows these words as they are. */
export const CLASS_NOT_FOUND = {
  code: 'CLASS_NOT_FOUND',
  message: "Cette classe n'existe pas ou a été supprimée.",
};

/** The school year running today where the school is. */
export async function schoolYearToday(db: Db, tenantId: string): Promise<string> {
  const school = await db.tenant.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return currentSchoolYear(school?.timezone);
}

/** Case, accents, spaces and punctuation: `cp a` and `CP-A` are the same name to a reader. */
export function foldName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

/**
 * The class a hand-typed name stands for, among those of one school year. Any
 * doubt is an error to show, not a choice to make: two years often share the same
 * names, and a pupil put in the wrong one goes missing from the right roster.
 */
export function matchClass<T extends ClassRef>(classes: readonly T[], name: string): T | null {
  const typed = name.trim();
  const exact = classes.find((candidate) => candidate.name === typed);
  if (exact) return exact;

  const close = classes.filter((candidate) => foldName(candidate.name) === foldName(typed));
  return close.length === 1 ? (close[0] ?? null) : null;
}

export function classesOfYear(db: Db, tenantId: string, schoolYear: string): Promise<ClassRef[]> {
  return db.class.findMany({
    where: { tenantId, schoolYear, deletedAt: null },
    select: { id: true, name: true },
  });
}

/** The class of this name in the current school year, or a 400 that says so. */
export async function classNamedOrThrow(db: Db, tenantId: string, name: string): Promise<ClassRef> {
  const schoolYear = await schoolYearToday(db, tenantId);
  const found = matchClass(await classesOfYear(db, tenantId, schoolYear), name);
  if (found) return found;
  throw new BadRequestException({
    code: 'CLASS_NOT_FOUND',
    message: `Aucune classe « ${name.trim()} » pour l'année ${schoolYear}.`,
  });
}

export async function classOrThrow(db: Db, tenantId: string, id: string): Promise<ClassRef> {
  const found = await db.class.findFirst({
    where: { id, tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  if (found) return found;
  throw new BadRequestException(CLASS_NOT_FOUND);
}
