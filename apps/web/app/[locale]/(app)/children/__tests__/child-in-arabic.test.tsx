import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { ARABIC_GRADEBOOK, WITHOUT_TERMS } from '@/lib/grades/__tests__/arabic-gradebook';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ChildDetailPage from '../[id]/page';

const page = () => <ChildDetailPage params={{ id: 's1' }} />;
const openTab = async (user: UserEvent, nth: number) =>
  user.click((await screen.findAllByRole('tab')).at(nth) as HTMLElement);

readsInArabic('The page of a child', { role: 'PARENT', page, routes: ARABIC_GRADEBOOK });

readsInArabic('The marks of a child', {
  role: 'PARENT',
  page,
  routes: ARABIC_GRADEBOOK,
  open: async (user) => openTab(user, 1),
  inKindergarten: false,
});

readsInArabic('The marks of a child in a school without terms', {
  role: 'PARENT',
  page,
  routes: { ...ARABIC_GRADEBOOK, ...WITHOUT_TERMS },
  open: async (user) => openTab(user, 1),
  inKindergarten: false,
});

readsInArabic('The attendance of a child', {
  role: 'PARENT',
  page,
  routes: ARABIC_GRADEBOOK,
  open: async (user) => openTab(user, -1),
});
