import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import TeachersPage from '../page';

const LEILA = anAccount('t1', 'ليلى', { lastName: 'منصور', email: '30@10.9' });

const teachers = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/teachers': () => ({
      items: [LEILA, { ...LEILA, id: 't2', firstName: 'سامي', ...closed }],
      total: 2,
    }),
    '/api/teachers/t1/subjects': () => ({ items: [{ subjectId: 'm1', name: 'الرياضيات' }] }),
    '/api/subjects': () => ({
      items: [{ id: 'm1', name: 'الرياضيات', code: null, emoji: '🔢', coefficient: 2, levels: [] }],
      total: 1,
    }),
  },
  page: () => <TeachersPage />,
} as const;

/** What can be asked about the first one, in this order: correct, subjects (not in a nursery), close. */
const [SUBJECTS, CLOSE] = [1, -1];
const ask = async (user: UserEvent, question: number) => {
  const row = await screen.findByRole('row', { name: /ليلى/ });
  await chooseByPlace(user, question, { inside: row });
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The teachers of a school, an account about to be closed', {
  ...teachers,
  open: async (user) => ask(user, CLOSE),
});

readsInArabic('The subjects of a teacher', {
  ...teachers,
  inKindergarten: false,
  open: async (user) => ask(user, SUBJECTS),
});

readsInArabic('The subjects of a teacher, in a school that has none', {
  ...teachers,
  inKindergarten: false,
  routes: { ...teachers.routes, '/api/subjects': () => ({ items: [], total: 0 }) },
  open: async (user) => ask(user, SUBJECTS),
});

readsInArabic('The teachers, as the staff reads them', { ...teachers, role: 'STAFF' });
