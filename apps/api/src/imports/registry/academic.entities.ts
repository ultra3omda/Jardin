import { createId } from '@paralleldrive/cuid2';
import { UserRole } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import { type ClassKey, releaseName } from '../../classes/class-names';
import { changedFields } from '../../student-health/shared/entry-trace';
import type { CellReader } from '../cell-reader';
import type { ImportContext } from '../import-types';
import { earlierLines, recordsEntity } from './records-entity';

const ADMIN = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN];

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
  roles: ADMIN,
  columns: [
    { key: 'name', required: true },
    { key: 'level', required: true },
    { key: 'schoolYear', required: true },
  ],
  rowSchema: (read) =>
    z.object({ name: read.words(50), level: read.words(30), schoolYear: read.schoolYear() }),
  async judge(rows, context) {
    const { tenantId, db, texts } = context;
    const years = [...new Set(rows.map(({ data }) => data.schoolYear))];
    const classes = await db.class.findMany({
      where: { tenantId, schoolYear: { in: years }, deletedAt: null },
      select: { name: true, level: true, schoolYear: true },
    });
    const known = new Map(classes.map((item) => [classKey(item), item]));
    const earlierLine = earlierLines();

    return ({ row, data: { level, ...key } }) => {
      const earlier = earlierLine(classKey(key), row);
      if (earlier) return { notice: texts.line.repeats(earlier) };
      const existing = known.get(classKey(key));
      if (!existing) return { write: () => addClass(context, level, { tenantId, ...key }) };
      if (changedFields(existing, { level }).length === 0) return {};
      const remark = texts.known.otherLevel(existing.name, existing.level);
      return { notice: { column: 'level', remark } };
    };
  },
});

// ── Subjects ─────────────────────────────────────────────────────────────────

const MAX_LEVELS = 30;
const MAX_LEVEL_LENGTH = 30;

const levels = (read: CellReader) =>
  z
    .string()
    .transform((text) =>
      text
        .split(/[;,،؛]/)
        .map((level) => level.trim())
        .filter(Boolean),
    )
    .refine(
      (names) =>
        names.length <= MAX_LEVELS && names.every((name) => name.length <= MAX_LEVEL_LENGTH),
      read.texts.cell.tooManyLevels(MAX_LEVELS, MAX_LEVEL_LENGTH),
    );

export const SUBJECTS_ENTITY = recordsEntity({
  id: 'subjects',
  roles: ADMIN,
  columns: [
    { key: 'name', required: true },
    { key: 'code', required: false },
    { key: 'emoji', required: false },
    { key: 'coefficient', required: false },
    { key: 'levels', required: false },
  ],
  rowSchema: (read) =>
    z.object({
      name: read.words(80),
      code: read.words(20).optional(),
      emoji: read.words(8).optional(),
      coefficient: read.decimalNumber(1, 10).optional(),
      levels: levels(read).optional(),
    }),
  async judge(_rows, { tenantId, db, texts }) {
    const subjects = await db.subject.findMany({
      where: { tenantId },
      // The last one of a name counts: a subject in use before an archived one.
      orderBy: { deletedAt: { sort: 'desc', nulls: 'last' } },
    });
    const known = new Map(subjects.map((subject) => [foldName(subject.name), subject]));
    const earlierLine = earlierLines();

    return ({ row, data: { name, ...settings } }) => {
      const earlier = earlierLine(foldName(name), row);
      if (earlier) return { notice: texts.line.repeats(earlier) };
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
          notice: texts.known.subjectComesBack(existing.name),
          async write() {
            await db.subject.update({ where: { id }, data: { ...settings, deletedAt: null } });
            return { id, isRestored: true, fields };
          },
        };
      }
      return fields.length === 0 ? {} : { notice: texts.known.otherSettings(existing.name) };
    };
  },
});

// ── Grade periods (trimestres) ───────────────────────────────────────────────

export const GRADE_PERIODS_ENTITY = recordsEntity({
  id: 'grade-periods',
  roles: ADMIN,
  columns: [
    { key: 'name', required: true },
    { key: 'schoolYear', required: true },
    { key: 'startDate', required: true },
    { key: 'endDate', required: true },
  ],
  rowSchema: (read) =>
    z
      .object({
        name: read.words(40),
        schoolYear: read.schoolYear(),
        startDate: read.day(),
        endDate: read.day(),
      })
      .refine(({ startDate, endDate }) => endDate > startDate, {
        path: ['endDate'],
        message: read.texts.cell.endsTooSoon,
      }),
  async judge(rows, { tenantId, db, texts }) {
    const years = [...new Set(rows.map(({ data }) => data.schoolYear))];
    const terms = await db.gradePeriod.findMany({
      where: { tenantId, schoolYear: { in: years } },
      select: { name: true, schoolYear: true, startDate: true, endDate: true },
    });
    const known = new Map(terms.map((term) => [classKey(term), term]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const earlier = earlierLine(classKey(data), row);
      if (earlier) return { notice: texts.line.repeats(earlier) };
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
      const isTheSame = changedFields(existing, { startDate, endDate }).length === 0;
      return isTheSame ? {} : { notice: texts.known.otherDates(existing.name) };
    };
  },
});
