import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { useOpenBalance } from '@/components/students/open-balance';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

const PUPILS = [
  { id: 's1', firstName: 'لينا', lastName: 'بن علي' },
  { id: 's2', firstName: 'نور', lastName: 'الطرابلسي' },
  { id: 's3', firstName: 'إلياس', lastName: 'الزواري' },
];

/** A page that archives them all, whatever it says itself. */
function Page() {
  const { archiveStudent, question } = useOpenBalance(PUPILS);
  const archiveAll = () =>
    PUPILS.forEach(({ id }) => void archiveStudent('token', id).catch(() => undefined));
  return (
    <>
      <button type="button" onClick={archiveAll}>
        أرشفة الجميع
      </button>
      {question}
    </>
  );
}

for (const [what, balances] of [
  [
    'to pay',
    [
      { due: 80, upcoming: 400 },
      { due: 0, upcoming: 400 },
      { due: 80, upcoming: 0 },
    ],
  ],
  ['due, and nothing to come', PUPILS.map(() => ({ due: 80, upcoming: 0 }))],
] as const) {
  const refusals = PUPILS.map(({ id }, i) => {
    const refusal = refuseWith(409, 'STUDENT_HAS_OPEN_BALANCE');
    Object.assign(refusal.body, balances[i]);
    return [`DELETE /api/students/${id}`, () => refusal];
  });
  readsInArabic(`Pupils who leave with something ${what}`, {
    role: 'SCHOOL_ADMIN',
    page: () => <Page />,
    routes: {},
    open: async (user: UserEvent) => {
      fakeSchoolRoutes(Object.fromEntries(refusals));
      await user.click(screen.getByRole('button'));
      await screen.findByRole('dialog');
    },
  });
}
