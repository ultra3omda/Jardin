import type { Appointment, AppointmentSlot } from '@/lib/api/appointments';

/** Nine in the morning at the school, eight in universal time. */
export const NOW = Date.parse('2026-12-23T08:00:00.000Z');

/** From three to twenty past three, on Christmas Eve, by the clock of the school. */
export function slot(data: Partial<AppointmentSlot> = {}): AppointmentSlot {
  return {
    id: 'slot-1',
    staffUserId: 'sami',
    staffName: 'Sami Gharbi',
    staffRole: 'TEACHER',
    startsAt: '2026-12-24T14:00:00.000Z',
    endsAt: '2026-12-24T14:20:00.000Z',
    ...data,
  };
}

export function appointment(
  data: Partial<Appointment> = {},
  at: Partial<AppointmentSlot> = {},
): Appointment {
  return {
    id: 'a1',
    status: 'REQUESTED',
    slot: slot(at),
    typeName: 'Suivi scolaire',
    parentName: 'Nadia Ben Ali',
    studentName: 'Lina Ben Ali',
    note: null,
    ...data,
  };
}

/** Yesterday, at the same time. */
export const YESTERDAY = {
  startsAt: '2026-12-22T14:00:00.000Z',
  endsAt: '2026-12-22T14:20:00.000Z',
};
