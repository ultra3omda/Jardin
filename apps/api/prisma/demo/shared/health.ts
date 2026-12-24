/** Health records, vaccines and visits to the infirmary. Families read them: nothing here is private. */
import type { InfirmaryOutcome } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { addDays, instantAt } from '../demo-clock';
import { pupilNamed, type DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';
import { emergencyContactOf, phoneNumber } from './people';

type RecordFacts = Pick<
  RowOf<'HealthRecord'>,
  'bloodType' | 'allergies' | 'chronicConditions' | 'medications' | 'dietaryRestrictions'
>;

export interface HealthPlan {
  /** Account of who keeps the infirmary. */
  nurse: string;
  records: (RecordFacts & { pupil: string })[];
  vaccines: { pupil: string; vaccineName: string; daysAgo: number; nextInDays?: number }[];
  visits: {
    key: string;
    pupil: string;
    /** So many school days ago. */
    daysAgo: number;
    at: string;
    reason: string;
    treatment: string;
    temperature?: number;
    outcome: InfirmaryOutcome;
  }[];
}

const DOCTOR = 'Dr Amira Chelly';
const DOCTOR_LINE = 80;

export function healthRows(school: DemoSchool, plan: HealthPlan): SchoolRows {
  const nurseId = school.accountId(plan.nurse);
  const { today, pastDays } = school.clock;
  return {
    HealthRecord: plan.records.map(({ pupil: name, ...facts }) => {
      const pupil = pupilNamed(school, name);
      const contact = emergencyContactOf(school, pupil);
      return {
        id: school.rowId('health', pupil.key),
        studentId: pupil.id,
        ...facts,
        doctorName: DOCTOR,
        doctorPhone: phoneNumber(DOCTOR_LINE),
        emergencyContactName: contact.name,
        emergencyContactPhone: contact.phone,
        updatedById: nurseId,
      };
    }),
    Vaccination: plan.vaccines.map(({ pupil, vaccineName, daysAgo, nextInDays }) => ({
      id: school.rowId('vaccine', pupil, vaccineName),
      studentId: pupilNamed(school, pupil).id,
      vaccineName,
      administeredAt: toDateColumn(addDays(today, -daysAgo)),
      nextDueAt: nextInDays ? toDateColumn(addDays(today, nextInDays)) : null,
      recordedById: nurseId,
    })),
    InfirmaryVisit: plan.visits.map(({ key, pupil, daysAgo, at, ...facts }) => {
      const visitedAt = instantAt(pastDays[daysAgo - 1], at);
      return {
        id: school.rowId('visit', key),
        studentId: pupilNamed(school, pupil).id,
        visitedAt,
        ...facts,
        recordedById: nurseId,
        createdAt: visitedAt,
      };
    }),
  };
}
