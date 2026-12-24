import { createId } from '@paralleldrive/cuid2';
import { TransportDirection, UserRole } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import { changedFields } from '../../student-health/shared/entry-trace';
import type { ImportContext, WrittenRecord } from '../import-types';
import { pupilsByName } from './pupil-names';
import { earlierLines, recordsEntity } from './records-entity';

const ADMIN_STAFF = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF];
const MAX_LINE_NAME = 120;
const MAX_SEATS = 200;

// ── Bus routes ───────────────────────────────────────────────────────────────

export const BUS_ROUTES_ENTITY = recordsEntity({
  id: 'bus-routes',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'name', required: true },
    { key: 'departureTime', required: true },
    { key: 'returnTime', required: false },
    { key: 'driverName', required: false },
    { key: 'driverPhone', required: false },
    { key: 'vehiclePlate', required: false },
    { key: 'capacity', required: false },
  ],
  rowSchema: (read) =>
    z.object({
      name: read.words(MAX_LINE_NAME),
      departureTime: read.clock(),
      returnTime: read.clock().optional(),
      driverName: read.words(160).optional(),
      driverPhone: read.words(40).optional(),
      vehiclePlate: read.words(20).optional(),
      capacity: read.wholeNumber(1, MAX_SEATS).optional(),
    }),
  async judge(_rows, { tenantId, db, texts }) {
    const lines = await db.busRoute.findMany({ where: { tenantId, deletedAt: null } });
    const known = new Map(lines.map((line) => [foldName(line.name), line]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const earlier = earlierLine(foldName(data.name), row);
      if (earlier) return { notice: texts.line.repeats(earlier) };
      const existing = known.get(foldName(data.name));
      if (!existing) {
        return {
          write: () =>
            db.busRoute.create({
              data: { id: createId(), tenantId, ...data },
              select: { id: true },
            }),
        };
      }
      const { name: _name, ...settings } = data;
      const isTheSame = changedFields(existing, settings).length === 0;
      return isTheSame ? {} : { notice: texts.known.otherSettings(existing.name) };
    };
  },
});

// ── Transport assignments (élève → ligne) ────────────────────────────────────

export const TRANSPORT_ASSIGNMENTS_ENTITY = recordsEntity({
  id: 'transport-assignments',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'student', required: true },
    { key: 'route', required: true },
    { key: 'direction', required: false },
  ],
  rowSchema: (read) =>
    z.object({
      student: read.words(160),
      route: read.words(MAX_LINE_NAME),
      direction: read
        .oneOf(({ words }) => words.directions, {
          [TransportDirection.MORNING]: ['aller', 'ida', 'ذهاب'],
          [TransportDirection.EVENING]: ['retour', 'vuelta', 'إياب'],
          [TransportDirection.BOTH]: ['aller et retour', 'matin et soir', 'A/R'],
        })
        .optional(),
    }),
  async judge(_rows, context) {
    const { tenantId, db, texts } = context;
    const findPupil = await pupilsByName(context);
    const findLine = await linesByName(context);
    const seats = await db.transportAssignment.findMany({
      where: { tenantId },
      select: { id: true, studentId: true, routeId: true, direction: true, deletedAt: true },
    });
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const pupil = findPupil(data.student);
      if ('problem' in pupil) return { error: { column: 'student', remark: pupil.problem } };
      const line = findLine(data.route);
      if ('problem' in line) return { error: { column: 'route', remark: line.problem } };

      const direction = data.direction ?? TransportDirection.BOTH;
      const seat = { studentId: pupil.id, routeId: line.id, direction };
      const earlier = earlierLine(Object.values(seat).join(' '), row);
      if (earlier) return { notice: texts.line.repeats(earlier) };

      const onThisLine = seats.filter(
        ({ studentId, routeId }) => studentId === pupil.id && routeId === line.id,
      );
      const isSeated = onThisLine.some(
        (taken) => !taken.deletedAt && (!data.direction || taken.direction === direction),
      );
      if (isSeated) return {};
      const removed = onThisLine.find((taken) => taken.direction === direction);
      return { write: () => giveSeat(context, seat, removed?.id) };
    };
  },
});

async function linesByName({
  db,
  tenantId,
  texts,
}: ImportContext): Promise<(typed: string) => { id: string } | { problem: string }> {
  const lines = await db.busRoute.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  return (typed) => {
    const [line, ...others] = lines.filter(({ name }) => foldName(name) === foldName(typed));
    if (!line) return { problem: texts.name.noBusLine(typed) };
    if (others.length > 0) return { problem: texts.name.severalBusLines(typed) };
    return { id: line.id };
  };
}

/** A place that was removed still holds its unique key: it comes back, as new. */
async function giveSeat(
  { db, tenantId }: ImportContext,
  seat: { studentId: string; routeId: string; direction: TransportDirection },
  removedId: string | undefined,
): Promise<WrittenRecord> {
  const { id } = removedId
    ? await db.transportAssignment.update({
        where: { id: removedId },
        data: { stopId: null, createdAt: new Date(), deletedAt: null },
        select: { id: true },
      })
    : await db.transportAssignment.create({
        data: { id: createId(), tenantId, ...seat },
        select: { id: true },
      });
  return { id, studentId: seat.studentId };
}
