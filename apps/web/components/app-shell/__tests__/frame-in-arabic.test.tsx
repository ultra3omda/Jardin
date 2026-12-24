import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { fakeNotifications } from '@/components/notifications/__tests__/fake-notifications';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { MESSAGES } from '@/lib/test-utils/in-locale';

import { OpenPage } from '../open-page';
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

const asked = (pathname: string, tenant: Partial<AuthTenant> | null) =>
  function askedPage() {
    page.pathname = pathname;
    useAuthStore.setState((now) => ({ tenant: tenant && { ...now.tenant!, ...tenant } }));
    return <OpenPage>{MESSAGES.ar.common.loading}</OpenPage>;
  };

readsInArabic('a page that only primary schools have', {
  role: 'SCHOOL_ADMIN',
  page: asked('/ar/bulletins', { type: 'KINDERGARTEN' }),
  routes: {},
});

readsInArabic('a page that only nurseries have', {
  role: 'SCHOOL_ADMIN',
  page: asked('/ar/journal', { type: 'PRIMARY_SCHOOL' }),
  routes: {},
});

readsInArabic('a page made for others', {
  role: 'PARENT',
  page: asked('/ar/commercial', {}),
  routes: {},
});

readsInArabic('a page of a school, for the platform', {
  role: 'SUPER_ADMIN',
  page: asked('/ar/messages', null),
  routes: {},
});
