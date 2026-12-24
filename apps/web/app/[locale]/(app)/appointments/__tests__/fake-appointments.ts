import type { Appointment, AppointmentSlot } from '@/lib/api/appointments';

/** Nine in the morning at the school, eight in universal time. */
export const NOW = new Date('2026-12-23T08:00:00Z');

/** From three to twenty past three, on Christmas Eve, by the clock of the school. */
export function slot(data: Partial<AppointmentSlot> = {}): AppointmentSlot {
  return {
    id: 'slot1',
    staffUserId: 'sami',
    staffName: 'Sami Gharbi',
    staffRole: 'TEACHER',
    startsAt: '2026-12-24T14:00:00.000Z',
    endsAt: '2026-12-24T14:20:00.000Z',
    isBooked: false,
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
    slotId: 'slot1',
    slot: slot({ isBooked: true, ...at }),
    typeId: 'type1',
    typeName: 'Suivi scolaire',
    parentUserId: 'nadia',
    parentName: 'Nadia Ben Ali',
    studentId: 'lina',
    studentName: 'Lina Ben Ali',
    note: null,
    createdAt: '2026-12-20T08:00:00.000Z',
    ...data,
  };
}

export const TYPES = [
  { id: 'type1', name: 'Suivi scolaire', durationMin: 20, active: true },
  { id: 'type2', name: 'Inscription', durationMin: 30, active: true },
];

/** Yesterday, at the same time. */
export const YESTERDAY = {
  startsAt: '2026-12-22T14:00:00.000Z',
  endsAt: '2026-12-22T14:20:00.000Z',
};
