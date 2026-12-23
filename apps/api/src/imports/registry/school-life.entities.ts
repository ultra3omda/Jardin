import { createId } from '@paralleldrive/cuid2';
import { MealRegime, RouteStatus, TransportDirection, UserRole } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import { TWIN_SELECT } from '../../student-health/shared/create-or-revive';
import { CURRENT_STUDENT } from '../../students/student-roster';
import type { ImportEntityDef, ImportInsertContext } from '../import-types';

const ADMIN_STAFF = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF];

/**
 * Finds a pupil of today by « Prénom Nom ». Where the first name ends is
 * unknown (« Mohamed Ali Ben Salah »), so the whole names are compared, whatever
 * the case, the accents and the spaces. Throws unless exactly one matches.
 */
async function pupilsByName({
  tx,
  tenantId,
}: ImportInsertContext): Promise<(typed: string) => string> {
  const pupils = await tx.student.findMany({
    where: { tenantId, ...CURRENT_STUDENT },
    select: { id: true, firstName: true, lastName: true },
  });
  const idsOf = new Map<string, string[]>();
  for (const { id, firstName, lastName } of pupils) {
    const name = foldName(`${firstName} ${lastName}`);
    idsOf.set(name, [...(idsOf.get(name) ?? []), id]);
  }
  return (typed) => {
    const [id, ...namesakes] = idsOf.get(foldName(typed)) ?? [];
    if (!id) throw new Error(`Élève introuvable : « ${typed.trim()} » (Prénom Nom attendu).`);
    if (namesakes.length > 0) {
      throw new Error(`Plusieurs élèves s'appellent « ${typed.trim()} » : saisissez leurs lignes à la main.`);
    }
    return id;
  };
}

// ── Meal plans (cantine: régime + allergies par élève) ───────────────────────
const mealRow = z.object({
  student: z.string().min(1).max(160),
  regime: z.enum([
    MealRegime.STANDARD,
    MealRegime.VEGETARIAN,
    MealRegime.HALAL,
    MealRegime.NO_PORK,
    MealRegime.OTHER,
  ]),
  allergies: z.string().max(500).optional().or(z.literal('')),
  active: z.string().optional().or(z.literal('')),
});
type MealRow = z.infer<typeof mealRow>;

export const MEAL_PLANS_ENTITY: ImportEntityDef<MealRow> = {
  id: 'meal-plans',
  label: 'Cantine (régimes & allergies)',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'student', label: 'Élève', required: true, example: 'Lina Ben Ali', hint: 'Prénom Nom (élève existant)' },
    { key: 'regime', label: 'Régime', required: true, example: 'STANDARD', hint: 'STANDARD, VEGETARIAN, HALAL, NO_PORK, OTHER' },
    { key: 'allergies', label: 'Allergies', required: false, example: 'Arachides, lactose' },
    { key: 'active', label: 'Actif', required: false, example: 'oui', hint: 'oui/non (défaut oui)' },
  ],
  rowSchema: mealRow,
  async insert(rows, context) {
    const { tenantId, tx } = context;
    const findPupil = await pupilsByName(context);
    let imported = 0;
    for (const r of rows) {
      const studentId = findPupil(r.student);
      const plan = {
        regime: r.regime,
        allergies: r.allergies || null,
        active: !/^(non|no|false|0)$/i.test((r.active ?? '').trim()),
      };
      const twin = await tx.mealPlan.findFirst({
        where: { tenantId, studentId },
        select: TWIN_SELECT,
      });
      if (!twin) {
        await tx.mealPlan.create({ data: { id: createId(), tenantId, studentId, ...plan } });
      } else if (twin.deletedAt) {
        await tx.mealPlan.update({
          where: { id: twin.id },
          data: { ...plan, notes: null, deletedAt: null },
        });
      } else {
        await tx.mealPlan.update({
          where: { id: twin.id },
          data: {
            regime: plan.regime,
            // A column the file does not have says nothing: an allergy must not vanish.
            ...(r.allergies === undefined ? {} : { allergies: plan.allergies }),
            ...(r.active === undefined ? {} : { active: plan.active }),
          },
        });
      }
      imported += 1;
    }
    return imported;
  },
};

// ── Bus routes ───────────────────────────────────────────────────────────────
const routeRow = z.object({
  name: z.string().min(1).max(120),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/, 'HH:MM'),
  returnTime: z.string().regex(/^\d{2}:\d{2}$/, 'HH:MM').optional().or(z.literal('')),
  driverName: z.string().max(160).optional().or(z.literal('')),
  driverPhone: z.string().max(40).optional().or(z.literal('')),
  vehiclePlate: z.string().max(20).optional().or(z.literal('')),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
});
type RouteRow = z.infer<typeof routeRow>;

export const BUS_ROUTES_ENTITY: ImportEntityDef<RouteRow> = {
  id: 'bus-routes',
  label: 'Lignes de bus',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'name', label: 'Nom', required: true, example: 'Ligne A - Nord' },
    { key: 'departureTime', label: 'Départ', required: true, example: '07:30', hint: 'HH:MM' },
    { key: 'returnTime', label: 'Retour', required: false, example: '16:30', hint: 'HH:MM' },
    { key: 'driverName', label: 'Chauffeur', required: false, example: 'M. Gharbi' },
    { key: 'driverPhone', label: 'Téléphone', required: false, example: '+216 20 123 456' },
    { key: 'vehiclePlate', label: 'Plaque', required: false, example: '123 TN 4567' },
    { key: 'capacity', label: 'Capacité', required: false, example: '30' },
  ],
  rowSchema: routeRow,
  async insert(rows, { tenantId, tx }) {
    let imported = 0;
    for (const r of rows) {
      const exists = await tx.busRoute.findFirst({ where: { tenantId, name: r.name.trim(), deletedAt: null } });
      if (exists) continue;
      await tx.busRoute.create({
        data: {
          id: createId(),
          tenantId,
          name: r.name.trim(),
          departureTime: r.departureTime,
          returnTime: r.returnTime || null,
          driverName: r.driverName || null,
          driverPhone: r.driverPhone || null,
          vehiclePlate: r.vehiclePlate || null,
          capacity: r.capacity ?? null,
          status: RouteStatus.ACTIVE,
        },
      });
      imported += 1;
    }
    return imported;
  },
};

// ── Transport assignments (élève → ligne) ────────────────────────────────────
const transportRow = z.object({
  student: z.string().min(1).max(160),
  route: z.string().min(1).max(120),
  direction: z
    .enum([TransportDirection.MORNING, TransportDirection.EVENING, TransportDirection.BOTH])
    .optional(),
});
type TransportRow = z.infer<typeof transportRow>;

export const TRANSPORT_ASSIGNMENTS_ENTITY: ImportEntityDef<TransportRow> = {
  id: 'transport-assignments',
  label: 'Affectations transport',
  roles: ADMIN_STAFF,
  columns: [
    { key: 'student', label: 'Élève', required: true, example: 'Lina Ben Ali', hint: 'Prénom Nom' },
    { key: 'route', label: 'Ligne', required: true, example: 'Ligne A - Nord', hint: 'Nom exact d’une ligne existante' },
    { key: 'direction', label: 'Sens', required: false, example: 'BOTH', hint: 'MORNING, EVENING, BOTH (défaut BOTH)' },
  ],
  rowSchema: transportRow,
  async insert(rows, context) {
    const { tenantId, tx } = context;
    const findPupil = await pupilsByName(context);
    let imported = 0;
    for (const r of rows) {
      const studentId = findPupil(r.student);
      const route = await tx.busRoute.findFirst({
        where: { tenantId, name: r.route.trim(), deletedAt: null },
        select: { id: true },
      });
      if (!route) throw new Error(`Ligne introuvable : "${r.route}".`);
      const direction = r.direction ?? TransportDirection.BOTH;
      const seat = { tenantId, studentId, routeId: route.id, direction };
      const twin = await tx.transportAssignment.findFirst({ where: seat, select: TWIN_SELECT });
      if (twin && !twin.deletedAt) continue;
      if (twin) {
        await tx.transportAssignment.update({
          where: { id: twin.id },
          data: { stopId: null, createdAt: new Date(), deletedAt: null },
        });
      } else {
        await tx.transportAssignment.create({ data: { id: createId(), ...seat } });
      }
      imported += 1;
    }
    return imported;
  },
};
