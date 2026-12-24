import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { fakeNotifications } from '@/components/notifications/__tests__/fake-notifications';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { MESSAGES } from '@/lib/test-utils/in-locale';

import { PageOfSchool } from '../page-of-school';
import { Sidebar } from '../sidebar';
import { Topbar } from '../topbar';

const page = vi.hoisted(() => ({ pathname: '/ar/dashboard' }));
vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));

const nothing = () => undefined;
const PUPIL = { id: 's1', firstName: 'سلمى', lastName: 'الطرابلسي' };

/** What is around every page: the menu, open as on a phone, and the bar at the top. */
function Frame() {
  return (
    <>
      <Sidebar onLogout={nothing} open onClose={nothing} />
      <Topbar onMenuClick={nothing} isMenuOpen={false} />
    </>
  );
}

const framed = () => {
  const { user } = useAuthStore.getState();
  useAuthStore.setState({ user: { ...user!, firstName: 'نادية', lastName: 'بن علي' } });
  return <Frame />;
};

async function search(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /^(البحث عن|Rechercher une)/ }));
  await user.type(await screen.findByRole('combobox'), 'سلمى');
}

const ROLES: UserRole[] = [
  'SCHOOL_ADMIN',
  'TEACHER',
  'STAFF',
  'PARENT',
  'COMMERCIAL',
  'SUPER_ADMIN',
];

for (const role of ROLES) {
  readsInArabic(`the frame of a ${role}`, {
    role,
    page: framed,
    routes: {
      ...fakeNotifications([]).routes,
      '/api/students': () => ({ items: [PUPIL], total: 1 }),
    },
    open: search,
    opensAnyway: true,
  });
}

readsInArabic('a page that only primary schools have', {
  role: 'SCHOOL_ADMIN',
  page: () => {
    page.pathname = '/ar/bulletins';
    useAuthStore.setState(({ tenant }) => ({ tenant: { ...tenant!, type: 'KINDERGARTEN' } }));
    return <PageOfSchool>{MESSAGES.ar.common.loading}</PageOfSchool>;
  },
  routes: {},
});
