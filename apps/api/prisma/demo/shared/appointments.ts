/** When families can meet the team, and who has already booked. */
import type { AppointmentStatus } from '@prisma/client';

import { instantAt, weekdayOf } from '../demo-clock';
import { pupilNamed, type DemoSchool } from '../demo-school';
import { isPublicHoliday } from '../holidays';
import type { RowOf, SchoolRows } from '../school-rows';

export interface MeetingPlan {
  types: { key: string; name: string; minutes: number }[];
  slots: MeetingSlot[];
}

interface MeetingSlot {
  /** Account of the member of the team who receives. */
  host: string;
  type: string;
  /** The first day of appointments to come is 1, the last one behind is -1. */
  day: number;
  at: string;
  booked?: Booking;
}

interface Booking {
  parent: string;
  pupil: string;
  status: AppointmentStatus;
  note?: string;
  /** School days ago. */
  askedDaysAgo: number;
  /** When the host answered, or when the appointment was held. */
  settledDaysAgo?: number;
}

const SATURDAY = 6;
const MINUTE_MS = 60_000;
const ASKED_AT = '19:10';
const ANSWERED_AT = '12:30';

/** Saturday ends at noon: the team receives on the other days. */
const isMeetingDay = (day: string): boolean => weekdayOf(day) !== SATURDAY && !isPublicHoliday(day);

/** The next days on which the team receives, the closest first. */
export const meetingDays = ({ clock }: DemoSchool): string[] => clock.nextDays.filter(isMeetingDay);

export function appointmentRows(school: DemoSchool, { types, slots }: MeetingPlan): SchoolRows {
  return {
    AppointmentType: types.map(({ key, name, minutes }) => ({
      id: school.rowId('meeting', key),
      name,
      durationMin: minutes,
    })),
    AppointmentSlot: slots.map((slot) => {
      const minutes = types.find(({ key }) => key === slot.type)?.minutes ?? 0;
      const startsAt = instantAt(dayOf(school, slot), slot.at);
      return {
        id: slotId(school, slot),
        staffUserId: school.accountId(slot.host),
        startsAt,
        endsAt: new Date(startsAt.getTime() + minutes * MINUTE_MS),
        isBooked: slot.booked !== undefined,
      };
    }),
    Appointment: slots.flatMap((slot) =>
      slot.booked ? [bookingRow(school, slot, slot.booked)] : [],
    ),
  };
}

const slotId = (school: DemoSchool, { host, day, at }: MeetingSlot): string =>
  school.rowId('slot', host, day < 0 ? 'past' : 'next', Math.abs(day), at);

function dayOf(school: DemoSchool, { day }: MeetingSlot): string {
  return day < 0
    ? school.clock.pastDays.filter(isMeetingDay)[-day - 1]
    : meetingDays(school)[day - 1];
}

function bookingRow(
  school: DemoSchool,
  slot: MeetingSlot,
  { parent, pupil, status, note, askedDaysAgo, settledDaysAgo }: Booking,
): RowOf<'Appointment'> {
  const { pastDays } = school.clock;
  const askedAt = instantAt(pastDays[askedDaysAgo - 1], ASKED_AT);
  return {
    id: school.rowId('appointment', slotId(school, slot)),
    slotId: slotId(school, slot),
    typeId: school.rowId('meeting', slot.type),
    parentUserId: school.accountId(parent),
    studentId: pupilNamed(school, pupil).id,
    status,
    note,
    createdAt: askedAt,
    updatedAt: settledDaysAgo ? instantAt(pastDays[settledDaysAgo - 1], ANSWERED_AT) : askedAt,
  };
}
