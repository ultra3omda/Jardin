import type { ClassTeacher, SchoolClass, TeacherSummary, TimeSlot } from '@/lib/api/classes';

const AT = '2026-09-01T08:00:00.000Z';

export const RIM: TeacherSummary = {
  id: 't1',
  firstName: 'Rim',
  lastName: 'Gharbi',
  isActive: true,
  email: 'rim@school.test',
};

/** Left the school: only the direction is still told the name. */
export const SAMI: TeacherSummary = { ...RIM, id: 't2', firstName: 'Sami', isActive: false };

export const aLesson = (overrides: Partial<TimeSlot> = {}): TimeSlot => ({
  id: 'l1',
  classId: 'c1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Mathématiques',
  teacherUserId: null,
  teacher: null,
  room: null,
  createdAt: AT,
  updatedAt: AT,
  ...overrides,
});

export const anAssignment = (overrides: Partial<ClassTeacher> = {}): ClassTeacher => ({
  id: 'a1',
  classId: 'c1',
  teacherUserId: RIM.id,
  teacher: RIM,
  subject: 'Mathématiques',
  isMainTeacher: true,
  createdAt: AT,
  ...overrides,
});

export const aClassPage = (overrides: Partial<SchoolClass> = {}): SchoolClass => ({
  id: 'c1',
  name: 'CP-A',
  level: 'CP',
  schoolYear: '2026-2027',
  createdAt: AT,
  updatedAt: AT,
  teachers: [],
  timeSlots: [],
  ...overrides,
});
