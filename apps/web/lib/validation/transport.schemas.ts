import { z } from 'zod';

import { say } from './say';

export const ROUTE_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export const DIRECTIONS = ['MORNING', 'EVENING', 'BOTH'] as const;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const time = z.string().refine((typed) => HHMM.test(typed), say('time'));

export const busRouteSchema = z.object({
  name: z.string().min(1).max(120),
  driverName: z.string().max(160).optional(),
  driverPhone: z.string().max(40).optional(),
  vehiclePlate: z.string().max(20).optional(),
  departureTime: time,
  returnTime: time.optional().or(z.literal('')),
  status: z.enum(ROUTE_STATUSES).optional(),
  capacity: z.coerce.number().int().min(1).optional(),
});
export type BusRouteValues = z.infer<typeof busRouteSchema>;

export const busStopSchema = z.object({
  name: z.string().trim().min(1).max(120),
  pickupTime: time.or(z.literal('')),
});
export type BusStopValues = z.infer<typeof busStopSchema>;

export const transportAssignmentSchema = z.object({
  studentId: z.string().min(1),
  routeId: z.string().min(1),
  stopId: z.string().optional(),
  direction: z.enum(DIRECTIONS).optional(),
});
export type TransportAssignmentValues = z.infer<typeof transportAssignmentSchema>;
