import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';
import { ARABIC_STUDENTS } from '../../students/__tests__/an-arabic-student';

import ParentsPage from '../page';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const parents = {
  role: 'SCHOOL_ADMIN',
  routes: {
    ...ARABIC_STUDENTS,
    '/api/parents/p3': () => null,
    '/api/students/directory': () => ({
      items: [{ id: 's9', firstName: 'آدم', lastName: 'منصور', classId: 'c1', className: null }],
      total: 1,
    }),
  },
  page: () => (
    <>
      <ParentsPage />
      <Toaster />
    </>
  ),
} as const;

/** What can be asked on the first card, in the order of its menu. */
const [CHILDREN, EDIT, CLOSE] = [0, 1, 2];
const ask = async (user: UserEvent, question: number) => {
  const [card] = within(await screen.findByRole('list')).getAllByRole('listitem');
  await chooseByPlace(user, question, { inside: card });
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The parents of a school, an account about to be closed', {
  ...parents,
  open: async (user) => ask(user, CLOSE),
});

readsInArabic('A parent being corrected, without a name nor a real phone', {
  ...parents,
  open: async (user) => {
    const dialog = await ask(user, EDIT);
    const [firstName, , phone] = dialog.getAllByRole('textbox') as HTMLElement[];
    await user.clear(firstName as HTMLElement);
    await user.clear(phone as HTMLElement);
    await user.type(phone as HTMLElement, '12');
    await user.click(dialog.getAllByRole('button').at(-1) as HTMLElement);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('The children of a parent, one about to be unlinked', {
  ...parents,
  open: async (user) => {
    const dialog = await ask(user, CHILDREN);
    const [child] = await dialog.findAllByRole('listitem');
    await user.click(within(child as HTMLElement).getByRole('button'));
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));
  },
});

readsInArabic('A parent without any child yet', {
  ...parents,
  routes: { ...parents.routes, '/api/parent-relations': () => ({ items: [], total: 0 }) },
  open: async (user) => ask(user, CHILDREN),
});

readsInArabic('An account just opened again', {
  ...parents,
  open: async (user) => {
    const cards = within(await screen.findByRole('list')).getAllByRole('listitem');
    await user.click(within(cards.at(-1) as HTMLElement).getByRole('button'));
    await screen.findByText(/هادي بن علي .*|.*هادي بن علي\./);
  },
});

readsInArabic('A parent somebody looks for in vain', {
  ...parents,
  open: async (user) => {
    await user.type(await screen.findByRole('searchbox'), 'زز');
    await waitFor(() => expect(screen.queryByRole('list')).not.toBeInTheDocument());
  },
});

readsInArabic('The parents, as the staff reads them', { ...parents, role: 'STAFF' });

describe('Opened by the page of the announcements', () => {
  beforeEach(() => goTo('/ar/parents?email=none'));
  afterEach(() => goTo('/ar/parents'));

  readsInArabic('The parents without an address', {
    ...parents,
    routes: {
      ...parents.routes,
      '/api/parents': () => {
        const { items, total } = ARABIC_STUDENTS['/api/parents']();
        return { items: items.map((parent) => ({ ...parent, email: 'p@import.invalid' })), total };
      },
    },
    open: async () => {
      expect(await screen.findByRole('checkbox')).toBeChecked();
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    },
  });
});
