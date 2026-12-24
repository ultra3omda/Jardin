import { createId } from '@paralleldrive/cuid2';
import { UserRole } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import { type ClassKey, releaseName } from '../../classes/class-names';
import { changedFields } from '../../student-health/shared/entry-trace';
import type { ImportContext } from '../import-types';
import { day, decimalNumber, schoolYear, words } from '../read-cells';
import { earlierLines, recordsEntity, repeats } from './records-entity';

const ADMIN = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN];

const SCHOOL_YEAR_COLUMN = {
  key: 'schoolYear',
  label: 'Année scolaire',
  required: true,
  example: '2026-2027',
};

// ── Classes ──────────────────────────────────────────────────────────────────

/** `CP A` and `CP-A` are the same class to whoever then files a pupil by its name. */
const classKey = (item: Pick<ClassKey, 'name' | 'schoolYear'>) =>
  `${item.schoolYear} ${foldName(item.name)}`;

async function addClass({ db }: ImportContext, level: string, key: ClassKey) {
  // A class removed long ago may still hold the name.
  await releaseName(db, key);
  return db.class.create({ data: { id: createId(), ...key, level }, select: { id: true } });
}

export const CLASSES_ENTITY = recordsEntity({
  id: 'classes',
  label: 'Classes',
  roles: ADMIN,
  columns: [
    { key: 'name', label: 'Nom', required: true, example: 'CP-A' },
    { key: 'level', label: 'Niveau', required: true, example: 'CP', hint: 'CP, CE1, 6e, PS…' },
    SCHOOL_YEAR_COLUMN,
  ],
  rowSchema: z.object({ name: words(50), level: words(30), schoolYear }),
  async judge(rows, context) {
    const { tenantId, db } = context;
    const years = [...new Set(rows.map(({ data }) => data.schoolYear))];
    const classes = await db.class.findMany({
      where: { tenantId, schoolYear: { in: years }, deletedAt: null },
      select: { name: true, level: true, schoolYear: true },
    });
    const known = new Map(classes.map((item) => [classKey(item), item]));
    const earlierLine = earlierLines();

    return ({ row, data: { level, ...key } }) => {
      const earlier = earlierLine(classKey(key), row);
      if (earlier) return { notice: repeats(earlier) };
      const existing = known.get(classKey(key));
      if (!existing) return { write: () => addClass(context, level, { tenantId, ...key }) };
      if (changedFields(existing, { level }).length === 0) return {};
      return {
        notice: `Niveau : « ${existing.name} » existe déjà en « ${existing.level} ». L'import ne le change pas.`,
      };
    };
  },
});

// ── Subjects ─────────────────────────────────────────────────────────────────

const MAX_LEVELS = 30;
const MAX_LEVEL_LENGTH = 30;

const levels = z
  .string()
  .transform((text) =>
    text
      .split(/[;,،؛]/)
      .map((level) => level.trim())
      .filter(Boolean),
  )
  .refine(
    (names) => names.length <= MAX_LEVELS && names.every((name) => name.length <= MAX_LEVEL_LENGTH),
    `${MAX_LEVELS} niveaux au plus, de ${MAX_LEVEL_LENGTH} caractères chacun`,
  );

export const SUBJECTS_ENTITY = recordsEntity({
  id: 'subjects',
  label: 'Matières',
  roles: ADMIN,
  columns: [
    { key: 'name', label: 'Nom', required: true, example: 'Mathématiques' },
    { key: 'code', label: 'Code', required: false, example: 'MATH' },
    { key: 'emoji', label: 'Emoji', required: false, example: '📐' },
    {
      key: 'coefficient',
      label: 'Coefficient',
      required: false,
      example: '4',
      hint: 'De 1 à 10. Vide : 1.',
    },
    {
      key: 'levels',
      label: 'Niveaux',
      required: false,
      example: 'CP;CE1;CE2',
      hint: 'Séparés par un point-virgule. Vide : tous les niveaux.',
    },
  ],
  rowSchema: z.object({
    name: words(80),
    code: words(20).optional(),
    emoji: words(8).optional(),
    coefficient: decimalNumber(1, 10).optional(),
    levels: levels.optional(),
  }),
  async judge(_rows, { tenantId, db }) {
    const subjects = await db.subject.findMany({
      where: { tenantId },
      // The last one of a name counts: a subject in use before an archived one.
      orderBy: { deletedAt: { sort: 'desc', nulls: 'last' } },
    });
    const known = new Map(subjects.map((subject) => [foldName(subject.name), subject]));
    const earlierLine = earlierLines();

    return ({ row, data: { name, ...settings } }) => {
      const earlier = earlierLine(foldName(name), row);
      if (earlier) return { notice: repeats(earlier) };
      const existing = known.get(foldName(name));
      if (!existing) {
        return {
          write: () =>
            db.subject.create({
              data: { id: createId(), tenantId, name, ...settings },
              select: { id: true },
            }),
        };
      }
      const fields = changedFields(existing, settings);
      if (existing.deletedAt) {
        const { id } = existing;
        return {
          notice: `« ${existing.name} » était archivée : elle revient, avec ses notes.`,
          async write() {
            await db.subject.update({ where: { id }, data: { ...settings, deletedAt: null } });
            return { id, isRestored: true, fields };
          },
        };
      }
      if (fields.length === 0) return {};
      return {
        notice: `« ${existing.name} » existe déjà avec d'autres réglages. L'import ne les change pas.`,
      };
    };
  },
});

// ── Grade periods (trimestres) ───────────────────────────────────────────────

export const GRADE_PERIODS_ENTITY = recordsEntity({
  id: 'grade-periods',
  label: 'Trimestres',
  roles: ADMIN,
  columns: [
    { key: 'name', label: 'Nom', required: true, example: 'T1' },
    SCHOOL_YEAR_COLUMN,
    { key: 'startDate', label: 'Début', required: true, example: '15/09/2026' },
    { key: 'endDate', label: 'Fin', required: true, example: '20/12/2026' },
  ],
  rowSchema: z
    .object({ name: words(40), schoolYear, startDate: day, endDate: day })
    .refine(({ startDate, endDate }) => endDate > startDate, {
      path: ['endDate'],
      message: 'doit venir après le début',
    }),
  async judge(rows, { tenantId, db }) {
    const years = [...new Set(rows.map(({ data }) => data.schoolYear))];
    const terms = await db.gradePeriod.findMany({
      where: { tenantId, schoolYear: { in: years } },
      select: { name: true, schoolYear: true, startDate: true, endDate: true },
    });
    const known = new Map(terms.map((term) => [classKey(term), term]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const earlier = earlierLine(classKey(data), row);
      if (earlier) return { notice: repeats(earlier) };
      const existing = known.get(classKey(data));
      if (!existing) {
        return {
          write: () =>
            db.gradePeriod.create({
              data: { id: createId(), tenantId, ...data },
              select: { id: true },
            }),
        };
      }
      const { startDate, endDate } = data;
      if (changedFields(existing, { startDate, endDate }).length === 0) return {};
      return {
        notice: `« ${existing.name} » existe déjà avec d'autres dates. L'import ne les change pas.`,
      };
    };
  },
});
