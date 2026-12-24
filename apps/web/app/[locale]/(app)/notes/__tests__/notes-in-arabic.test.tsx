import { ARABIC_GRADEBOOK, WITHOUT_TERMS } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import NotesPage from '../page';

const page = () => <NotesPage />;
const school = { page, routes: ARABIC_GRADEBOOK, inKindergarten: false };

readsInArabic('The classes a teacher enters marks for', { ...school, role: 'TEACHER' });
readsInArabic('The classes the direction enters marks for', { ...school, role: 'SCHOOL_ADMIN' });
readsInArabic('The marks of a family', { ...school, role: 'PARENT' });
readsInArabic('The marks of a family in a school without terms', {
  ...school,
  role: 'PARENT',
  routes: { ...ARABIC_GRADEBOOK, ...WITHOUT_TERMS },
});
