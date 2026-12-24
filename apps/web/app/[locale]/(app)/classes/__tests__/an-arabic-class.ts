import type { SchoolClass, TeacherSummary } from '@/lib/api/classes';

import { aClassPage, aLesson, anAssignment, RIM } from './a-class';

const LEILA: TeacherSummary = { ...RIM, firstName: 'ليلى', lastName: 'منصور' };
const SAMI: TeacherSummary = {
  ...RIM,
  id: 't2',
  firstName: 'سامي',
  lastName: 'الطرابلسي',
  isActive: false,
};

/** A class of a school that writes in Arabic: whatever is Latin on a page is then a text of ours. */
export const ARABIC_CLASS: SchoolClass = aClassPage({
  name: 'الأولى أ',
  level: 'السنة الأولى',
  studentCount: 24,
  teachers: [
    anAssignment({ teacher: LEILA, subject: 'الرياضيات' }),
    anAssignment({ id: 'a2', teacher: SAMI, subject: 'الرسم', isMainTeacher: false }),
  ],
  timeSlots: [
    aLesson({ subject: 'الرياضيات', teacher: LEILA, room: 'القاعة 12' }),
    aLesson({ id: 'l2', subject: 'الرسم', teacher: SAMI, dayOfWeek: 6 }),
  ],
});
export const NEXT_CLASS: SchoolClass = {
  ...ARABIC_CLASS,
  id: 'c2',
  name: 'الثانية أ',
  level: 'السنة الثانية',
  schoolYear: '2027-2028',
  studentCount: 0,
};

/** What the API answers about them, and about who and what they can be given. */
export const ARABIC_SCHOOL = {
  '/api/classes': () => ({ items: [ARABIC_CLASS, NEXT_CLASS], total: 2 }),
  '/api/classes/c1': () => ARABIC_CLASS,
  '/api/students': () => ({
    items: [{ id: 's1', firstName: 'سلمى', lastName: 'بن علي' }],
    total: 1,
    page: 1,
    pageSize: 100,
  }),
  '/api/students/directory': () => ({
    items: [{ id: 's1', firstName: 'سلمى', lastName: 'بن علي', classId: 'c1', className: null }],
    total: 1,
  }),
  '/api/teachers': () => ({ items: [{ ...LEILA, deletedAt: null }], total: 1 }),
  '/api/subjects': () => ({
    items: [
      { id: 'm1', name: 'الرياضيات', code: null, emoji: '🔢', coefficient: 2, levels: [] },
      { id: 'm2', name: 'الرسم', code: null, emoji: null, coefficient: 1, levels: [] },
    ],
    total: 2,
  }),
};
