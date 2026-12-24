import { createId } from '@paralleldrive/cuid2';
import { TransportDirection, UserRole } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import { changedFields } from '../../student-health/shared/entry-trace';
import type { ImportContext, WrittenRecord } from '../import-types';
import { clock, oneOf, wholeNumber, words } from '../read-cells';
import { pupilsByName } from './pupil-names';
import { earlierLines, recordsEntity, repeats } from './records-entity';

const ADMIN_STAFF = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF];
const MAX_LINE_NAME = 120;
const MAX_SEATS = 200;

// ── Bus routes ───────────────────────────────────────────────────────────────

export const BUS_ROUTES_ENTITY = recordsEntity({
  id: 'bus-routes',
  label: 'Lignes de bus',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'name', label: 'Nom', required: true, example: 'Ligne A - Nord' },
    { key: 'departureTime', label: 'Départ', required: true, example: '07:30' },
    { key: 'returnTime', label: 'Retour', required: false, example: '16:30' },
    { key: 'driverName', label: 'Chauffeur', required: false, example: 'M. Gharbi' },
    { key: 'driverPhone', label: 'Téléphone', required: false, example: '20 123 456' },
    { key: 'vehiclePlate', label: 'Plaque', required: false, example: '123 TN 4567' },
    {
      key: 'capacity',
      label: 'Capacité',
      required: false,
      example: '30',
      hint: 'Nombre de places',
    },
  ],
  rowSchema: z.object({
    name: words(MAX_LINE_NAME),
    departureTime: clock,
    returnTime: clock.optional(),
    driverName: words(160).optional(),
    driverPhone: words(40).optional(),
    vehiclePlate: words(20).optional(),
    capacity: wholeNumber(1, MAX_SEATS).optional(),
  }),
  async judge(_rows, { tenantId, db }) {
    const lines = await db.busRoute.findMany({ where: { tenantId, deletedAt: null } });
    const known = new Map(lines.map((line) => [foldName(line.name), line]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const earlier = earlierLine(foldName(data.name), row);
      if (earlier) return { notice: repeats(earlier) };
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
      if (changedFields(existing, settings).length === 0) return {};
      return {
        notice: `« ${existing.name} » existe déjà avec d'autres réglages. L'import ne les change pas.`,
      };
    };
  },
});

// ── Transport assignments (élève → ligne) ────────────────────────────────────

export const TRANSPORT_ASSIGNMENTS_ENTITY = recordsEntity({
  id: 'transport-assignments',
  label: 'Affectations transport',
  roles: ADMIN_STAFF,
  columns: [
    {
      key: 'student',
      label: 'Élève',
      required: true,
      example: 'Lina Ben Ali',
      hint: 'Prénom puis nom d’un élève déjà inscrit',
    },
    {
      key: 'route',
      label: 'Ligne',
      required: true,
      example: 'Ligne A - Nord',
      hint: 'Nom d’une ligne de bus déjà créée',
    },
    {
      key: 'direction',
      label: 'Sens',
      required: false,
      example: 'Aller-retour',
      hint: 'Matin, Soir ou Aller-retour. Vide : aller-retour.',
    },
  ],
  rowSchema: z.object({
    student: words(160),
    route: words(MAX_LINE_NAME),
    direction: oneOf(
      {
        [TransportDirection.MORNING]: ['matin', 'aller'],
        [TransportDirection.EVENING]: ['soir', 'retour'],
        [TransportDirection.BOTH]: ['aller-retour', 'aller et retour', 'matin et soir', 'A/R'],
      },
      'Matin, Soir ou Aller-retour',
    ).optional(),
  }),
  async judge(_rows, context) {
    const { tenantId, db } = context;
    const findPupil = await pupilsByName(context);
    const findLine = await linesByName(context);
    const seats = await db.transportAssignment.findMany({
      where: { tenantId },
      select: { id: true, studentId: true, routeId: true, direction: true, deletedAt: true },
    });
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const pupil = findPupil(data.student);
      if ('error' in pupil) return pupil;
      const line = findLine(data.route);
      if ('error' in line) return line;

      const direction = data.direction ?? TransportDirection.BOTH;
      const seat = { studentId: pupil.id, routeId: line.id, direction };
      const earlier = earlierLine(Object.values(seat).join(' '), row);
      if (earlier) return { notice: repeats(earlier) };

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
}: ImportContext): Promise<(typed: string) => { id: string } | { error: string }> {
  const lines = await db.busRoute.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  return (typed) => {
    const [line, ...others] = lines.filter(({ name }) => foldName(name) === foldName(typed));
    if (!line) return { error: `Ligne : « ${typed} » n'existe pas. Créez-la d'abord.` };
    if (others.length > 0) {
      return { error: `Ligne : plusieurs lignes s'appellent « ${typed} ». Renommez-les d'abord.` };
    }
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
