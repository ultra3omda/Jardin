import type { ParentRelation } from '@/lib/api/parent-relations';
import type { StudentFile } from '@/lib/api/students';

import { aStudentFile } from './a-student';

/** An address without a letter: whatever is Latin on a page is then a text of ours. */
const ADDRESS = '20@10.9';

/** The file of a pupil whose school writes in Arabic. */
export const LINA: StudentFile = aStudentFile({
  firstName: 'لينا',
  lastName: 'بن علي',
  classroom: 'الأولى أ',
  class: { id: 'c1', name: 'الأولى أ', level: 'السنة الأولى' },
  previousSchooling: 'روضة الزيتونة',
  parentEmail: ADDRESS,
  addressLine: '12 نهج البرتقال',
  city: 'تونس',
  medicalNotes: 'حساسية من الفول السوداني',
});
const ARCHIVED: StudentFile = {
  ...LINA,
  id: 's2',
  firstName: 'نور',
  classId: null,
  class: null,
  classroom: '',
  archivedAt: '2026-11-30T09:00:00.000Z',
};

const FATIMA = { id: 'p1', firstName: 'فاطمة', lastName: 'بن علي', email: '30@10.9' };
const account = (person: typeof FATIMA) => ({
  ...person,
  phone: '+216 22 345 678',
  role: 'PARENT',
  createdAt: '2025-09-01T08:00:00.000Z',
  deletedAt: null,
});
export const LINK: ParentRelation = {
  id: 'l1',
  parentUserId: FATIMA.id,
  studentId: LINA.id,
  relationType: 'MOTHER',
  isPrimaryContact: true,
  createdAt: '2025-09-01T08:00:00.000Z',
  parent: { ...FATIMA, isActive: true },
  student: { id: LINA.id, firstName: 'لينا', lastName: 'بن علي', classroom: 'الأولى أ' },
};

/** What the API answers about them. */
export const ARABIC_STUDENTS = {
  '/api/students': (url: URL) => {
    const items = url.searchParams.get('status') === 'ARCHIVED' ? [ARCHIVED] : [LINA];
    return { items, total: items.length, page: 1, pageSize: 25 };
  },
  '/api/students/s1': () => LINA,
  '/api/classes': () => ({
    items: [
      { id: 'c1', name: 'الأولى أ', level: 'السنة الأولى', schoolYear: '2026-2027' },
      { id: 'c2', name: 'الأولى ب', level: 'السنة الأولى', schoolYear: '2026-2027' },
    ],
    total: 2,
  }),
  '/api/parent-relations': () => ({ items: [LINK], total: 1 }),
  '/api/parents': () => ({
    items: [
      account(FATIMA),
      account({ ...FATIMA, id: 'p2', firstName: 'كريم' }),
      { ...account({ ...FATIMA, id: 'p3', firstName: 'هادي' }), deletedAt: '2026-11-30T09:00:00Z' },
    ],
    total: 3,
  }),
};
