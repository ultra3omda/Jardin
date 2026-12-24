import { aLesson } from '../../classes/__tests__/a-class';
import { ARABIC_CLASS, ARABIC_SCHOOL } from '../../classes/__tests__/an-arabic-class';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import SchedulePage from '../page';

const page = () => <SchedulePage />;
const routes = {
  ...ARABIC_SCHOOL,
  '/api/classes/my-schedule': () => ({
    schoolYear: '2026-2027',
    items: [{ ...aLesson({ subject: 'الرياضيات' }), className: 'الأولى أ' }],
    total: 1,
  }),
};

readsInArabic('The timetable of a teacher', { role: 'TEACHER', page, routes });

readsInArabic('The timetable of the classes', { role: 'SCHOOL_ADMIN', page, routes });

readsInArabic('The timetable of a class that has no lesson yet', {
  role: 'PARENT',
  page,
  routes: { ...routes, '/api/classes/c1': () => ({ ...ARABIC_CLASS, timeSlots: [] }) },
});
