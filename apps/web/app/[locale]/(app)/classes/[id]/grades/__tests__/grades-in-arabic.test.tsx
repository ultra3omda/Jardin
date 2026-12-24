import { fireEvent, screen, within } from '@testing-library/react';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ARABIC_GRADEBOOK, WITHOUT_TERMS } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ClassGradesPage from '../page';

const MARK = '/api/evaluations/e1/grades';
const sheetOf = (role: 'TEACHER' | 'SCHOOL_ADMIN') =>
  ({
    role,
    page: () => <ClassGradesPage params={{ id: 'c1', locale: 'ar' }} searchParams={{}} />,
    routes: { ...ARABIC_GRADEBOOK, [MARK]: () => refuse(403) },
    inKindergarten: false,
  }) as const;
const type = (field: HTMLElement | undefined, text: string) => {
  fireEvent.change(field as HTMLElement, { target: { value: text } });
  fireEvent.blur(field as HTMLElement);
};

readsInArabic('The marks of a class, three of which cannot be saved', {
  ...sheetOf('TEACHER'),
  open: async () => {
    const [first, second, third] = await screen.findAllByRole('textbox');
    type(first, '25');
    type(second, 'غائب');
    type(third, '12,345');
  },
});

readsInArabic('The marks of a class, one that the API refuses while another is removed', {
  ...sheetOf('TEACHER'),
  open: async (user) => {
    const [first, second] = await screen.findAllByRole('textbox');
    type(second, '14');
    await screen.findByRole('button', { name: /إعادة/ });
    type(first, '');
    await screen.findByRole('dialog');
    await user.click(
      within(screen.getByRole('dialog')).getAllByRole('button').at(-1) as HTMLElement,
    );
  },
});

readsInArabic('The marks of a class, a new assessment being created', {
  ...sheetOf('TEACHER'),
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    await within(await screen.findByRole('dialog')).findAllByRole('combobox');
  },
});

readsInArabic('The marks of a closed term', {
  ...sheetOf('TEACHER'),
  routes: {
    ...ARABIC_GRADEBOOK,
    '/api/evaluations/grid': () => {
      const sheet = ARABIC_GRADEBOOK['/api/evaluations/grid']();
      return { ...sheet, canEdit: false, period: { ...sheet.period, isClosed: true } };
    },
  },
});

readsInArabic('The marks of a class without terms, for a teacher', {
  ...sheetOf('TEACHER'),
  routes: { ...ARABIC_GRADEBOOK, ...WITHOUT_TERMS },
});

readsInArabic('The marks of a class without terms, for the direction', {
  ...sheetOf('SCHOOL_ADMIN'),
  routes: { ...ARABIC_GRADEBOOK, ...WITHOUT_TERMS },
});
